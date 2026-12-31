/**
 * Reading statement files: Chase, Amex and the bank's CSV. Each is
 * recognized by its column names, not their positions. No React, no storage.
 *
 * Amounts are turned into "money out": a purchase is positive, a refund or
 * a deposit is negative, whatever sign the bank used.
 */

export type StatementFormat = 'chase' | 'amex' | 'bank' | 'mastercard' | 'venmo'

/** One transaction as read from a file, before sorting. */
export type Tx = {
  /** Stable id: the same line in an overlapping file gets the same id, so it isn't added twice. */
  id: string
  /** "Prime", "Reserve", "Sapphire", "Amex", "Mastercard", "Venmo", "Bank". */
  account: string
  /** 'YYYY-MM-DD' */
  date: string
  /** The statement's description, e.g. "TST*BAWARCHI INDIAN - MA". */
  raw: string
  /** Chase's memo (you write what you bought there), else ''. */
  memo: string
  /** Chase's own category ("Food & Drink"), used as a last guess. */
  bankCategory: string
  /** Money out: positive = spent, negative = refund or money in. */
  amount: number
  file: string
  /** Venmo only: what paid for it ("Checking *1111", "Venmo balance"), or where money in went. */
  source?: string
  /** What you changed by hand. */
  fix?: Fix
}

/** One item of a split purchase, e.g. trash bags · Household · $11. */
export type Split = { item: string; category: string; amount: number; /** Being sent back: counts as Returns until refunded. */ returning?: boolean }

export type Fix = {
  store?: string
  category?: string
  personal?: boolean
  tags?: string[]
  note?: string
  /** For money back on a card: the purchase it's for (its id), or null for "not for a purchase". Unset = guess. */
  creditFor?: string | null
  /** Items with their own category; whatever is left stays in the purchase's category. */
  splits?: Split[]
  /** Someone owes you (part of) this purchase. `paid` notes money they gave back outside the cards (cash…). */
  owed?: { who: string; amount: number; paid?: { date: string; amount: number; note?: string }[] }
  /**
   * You're sending (part of) it back. `amount` is a part not split out as an item (items have their own
   * `returning` tick). `refunded` notes money back that isn't on the card (a gift card, cash).
   */
  returning?: { amount?: number; refunded?: { date: string; amount: number; note?: string }[] }
  /** Money in that's someone paying you back, put towards what they owe (purchase ids). */
  repays?: { who: string; items: { for: string; amount: number }[] }
}

export type Statement = {
  format: StatementFormat
  /** Transactions to keep. */
  txs: Tx[]
  /** Card payments seen on a card's own statement: skipped, the bank side is enough. */
  payments: number
  /** Date range covered, for the import summary. */
  from: string | null
  to: string | null
}

/** Split CSV (or tab-separated) text into rows of cells. Handles "quoted, cells" and "" inside quotes. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '')
  const firstLines = clean.split(/\r?\n/).slice(0, 8).join('\n')
  const delimiter = (firstLines.match(/\t/g)?.length ?? 0) > (firstLines.match(/,/g)?.length ?? 0) ? '\t' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && cell.trim() === '') {
      quoted = true
      cell = ''
    } else if (c === delimiter) {
      row.push(cell.trim())
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++
      row.push(cell.trim())
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length) {
    row.push(cell.trim())
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c !== ''))
}

/** "11/12/2026", "11/12/26" or "2026-11-12" → "2026-11-12". */
export function parseDate(s: string): string | null {
  const t = s.trim()
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
  if (!m) return null
  const year = m[3].length === 2 ? `20${m[3]}` : m[3]
  const month = Number(m[1])
  const day = Number(m[2])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return `${year}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`
}

/** "-1,234.50", "$12.00", "(5.00)" → number, or null. */
export function parseAmount(s: string): number | null {
  let t = s.trim().replace(/[$,\s]/g, '')
  const negative = /^\(.*\)$/.test(t)
  if (negative) t = t.slice(1, -1)
  if (!/^[-+]?\d*\.?\d+$/.test(t)) return null
  const n = Number(t)
  return Math.round((negative ? -n : n) * 100) / 100
}

/** Card payments on a card's own statement ("AUTOPAY PAYMENT - THANK YOU"). */
const CARD_PAYMENT = /AUTOPAY|PAYMENT\s*-?\s*THANK\s*YOU|PAYMENT RECEIVED|ONLINE PAYMENT|MOBILE PAYMENT/i

/** The last 4 digits in a file name like "Chase7731_Activity.csv", to remember which card it is. */
export const cardDigits = (fileName: string) => fileName.match(/(?<!\d)(\d{4})(?!\d)/)?.[1] ?? null

/**
 * Read a statement. `account` names the card for Chase files (Prime or
 * Reserve); Amex and bank files name themselves.
 */
export function readStatement(text: string, fileName: string, account?: string): Statement {
  const rows = parseCsv(text)
  const venmoAt = rows.slice(0, 12).findIndex((r) => r.some((c) => c.toLowerCase() === 'datetime') && r.some((c) => c.toLowerCase() === 'amount (total)'))
  if (venmoAt >= 0) return readVenmo(rows, venmoAt, fileName)
  // The header is the first row with "Description" and "Amount" (or Debit) (the bank's file has 3 lines before it).
  const headerAt = rows.slice(0, 12).findIndex((r) => {
    const cells = r.map((c) => c.toLowerCase())
    return cells.includes('description') && (cells.includes('amount') || cells.includes('debit'))
  })
  if (headerAt < 0) throw new Error(`${fileName}: couldn't find the columns. A Chase, Amex or bank CSV needs Description and Amount columns.`)
  const header = rows[headerAt].map((c) => c.toLowerCase())
  const col = (name: string) => header.indexOf(name)

  const format: StatementFormat =
    col('debit') >= 0 && col('credit') >= 0
      ? 'mastercard'
      : col('transaction date') >= 0 && col('post date') >= 0
        ? 'chase'
        : col('aba num') >= 0 || col('bai code') >= 0 || col('account name') >= 0
          ? 'bank'
          : 'amex'
  const dateCol = col('transaction date') >= 0 ? col('transaction date') : col('date')
  if (dateCol < 0) throw new Error(`${fileName}: couldn't find a Date column.`)
  const name = format === 'amex' ? 'Amex' : format === 'bank' ? 'Bank' : format === 'mastercard' ? 'Mastercard' : (account ?? 'Chase')

  const seen = new Map<string, number>()
  const txs: Tx[] = []
  let payments = 0
  for (const r of rows.slice(headerAt + 1)) {
    const date = parseDate(r[dateCol] ?? '')
    const raw = (r[col('description')] ?? '').replace(/\s+/g, ' ').trim()
    // Mastercard: purchases in Debit, payments and refunds in Credit, both as plus.
    const debit = format === 'mastercard' ? parseAmount(r[col('debit')] ?? '') : null
    const credit = format === 'mastercard' ? parseAmount(r[col('credit')] ?? '') : null
    const value = format === 'mastercard' ? (debit === null && credit === null ? null : (credit ?? 0) - (debit ?? 0)) : parseAmount(r[col('amount')] ?? '')
    if (!date || value === null || !raw) continue
    // Chase, Mastercard (as worked out above) and the bank show purchases as minus; Amex shows them as plus.
    const amount = format === 'amex' ? value : Math.round(-value * 100) / 100 + 0
    if (format === 'chase' && /^payment$/i.test(r[col('type')] ?? '')) {
      payments++
      continue
    }
    if ((format === 'amex' || format === 'mastercard') && amount < 0 && (CARD_PAYMENT.test(raw) || (format === 'mastercard' && /\bPYMT\b|PAYMENT/i.test(raw)))) {
      payments++
      continue
    }
    const key = `${name}|${date}|${amount.toFixed(2)}|${raw}`
    const n = (seen.get(key) ?? 0) + 1
    seen.set(key, n)
    txs.push({
      id: `${key}|${n}`,
      account: name,
      date,
      raw,
      memo: format === 'chase' ? (r[col('memo')] ?? '').trim() : '',
      bankCategory: format === 'chase' ? (r[col('category')] ?? '').trim() : '',
      amount,
      file: fileName,
    })
  }
  const dates = txs.map((t) => t.date).sort()
  return { format, txs, payments, from: dates[0] ?? null, to: dates.at(-1) ?? null }
}

/**
 * Venmo's monthly statement: a few lines before the header, a blank first
 * column, and a long note at the end. Each payment becomes "VENMO TO JAKE"
 * or "VENMO FROM JAKE" with the Venmo note as its memo. Transfers to your
 * bank are kept as "VENMO TRANSFER TO BANK" (sorted as Skip: it's your own
 * money moving). Only finished ones count, not pending or cancelled.
 */
function readVenmo(rows: string[][], headerAt: number, fileName: string): Statement {
  const header = rows[headerAt].map((c) => c.toLowerCase())
  const col = (name: string) => header.indexOf(name)
  const at = (r: string[], name: string) => (col(name) >= 0 ? (r[col(name)] ?? '').trim() : '')
  const txs: Tx[] = []
  for (const r of rows.slice(headerAt + 1)) {
    const id = at(r, 'id')
    const date = parseDate(at(r, 'datetime'))
    const value = parseAmount(at(r, 'amount (total)'))
    if (!id || !date || value === null) continue
    if (/cancel|fail|pending|declin/i.test(at(r, 'status'))) continue
    const type = at(r, 'type')
    // Money out is plus, as everywhere else.
    const amount = Math.round(-value * 100) / 100 + 0
    let raw: string
    if (/transfer/i.test(type)) raw = amount > 0 ? 'VENMO TRANSFER TO BANK' : 'VENMO TRANSFER FROM BANK'
    else {
      // A charge is asked for by the other person: who they are flips.
      const charge = /charge|request/i.test(type)
      const other = (amount > 0) !== charge ? at(r, 'to') : at(r, 'from')
      raw = `VENMO ${amount > 0 ? 'TO' : 'FROM'} ${other.toUpperCase() || type.toUpperCase()}`.trim()
    }
    txs.push({ id: `Venmo|${id}`, account: 'Venmo', date, raw, memo: at(r, 'note'), bankCategory: '', amount, file: fileName, source: at(r, 'funding source') || at(r, 'destination') })
  }
  const dates = txs.map((t) => t.date).sort()
  return { format: 'venmo', txs, payments: 0, from: dates[0] ?? null, to: dates.at(-1) ?? null }
}
