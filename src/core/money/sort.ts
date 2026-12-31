import { categoryOf } from './categories'
import type { Tx } from './csv'
import { cleanName, matchStore, norm, splitVia, type Store } from './stores'
import { paidFromOutside, venmoPerson } from './venmo'

/**
 * Sorting a transaction: which store, which category, family or personal,
 * and tags. Worked out fresh every time from the transaction, what you fixed
 * by hand, and the store list, so a new rule applies to old transactions too.
 */

export type Sorted = Tx & {
  store: string
  via: string | null
  /** null = still to sort. */
  category: string | null
  personal: boolean
  tags: string[]
  note: string
  /** Why it got its category, shown as a hint. */
  how: 'you' | 'rule' | 'store' | 'app' | 'bank' | 'chase' | 'credit' | 'venmo' | 'none'
  /** The store says always ask (Venmo, Wawa) and you haven't said yet. */
  ask: boolean
  /** Money back on a card (a statement credit or refund): the purchase it's for, if known. */
  credit?: { for: string | null; guessed: boolean }
}

const RETURN_MEMO = /\breturn(s|ed|ing)?\b/i
/** A card's own money back ("PELOTON CREDIT $10/MONTH", "Offer:New York Magazine"), as opposed to a store's refund. */
const STATEMENT_CREDIT = /CREDIT|OFFER|REWARD|CASH ?BACK|STATEMENT/i

/** Lines that are the same on every card and bank, checked before the store list. */
const RULES: { re: RegExp; store?: string; category: string }[] = [
  {
    re: /\b(ANNUAL|MEMBERSHIP|LATE|FOREIGN TRANS(ACTION)?|CASH ADVANCE|BALANCE TRANSFER|OVERDRAFT|RETURNED PAYMENT|MONTHLY (SERVICE|MAINTENANCE)|ATM|WIRE|SERVICE) FEE|INTEREST CHARGE|FINANCE CHARGE|PURCHASE INTEREST/i,
    category: 'Fees',
  },
  // Moving your own money between Venmo and the bank.
  { re: /^VENMO TRANSFER (TO|FROM) BANK$/, store: 'Venmo transfer', category: 'Skip' },
  // The Prime membership itself, not Amazon shopping.
  { re: /AMAZON PRIME|AMZN PRIME|PRIME VIDEO|PRIME MEMBERSHIP|PRIMEVIDEO/i, store: 'Amazon Prime', category: 'Subscriptions' },
]

/** What the bank's own lines are. Checked before stores, so "TARGET CARD SRVC PAYMENT" isn't a Target purchase. */
const BANK_RULES: { re: RegExp; store: string; category: string; moneyIn?: boolean }[] = [
  // No Target card CSV, so paying the Target card is the record of that spending.
  { re: /TARGET CARD/i, store: 'Target card', category: 'Target' },
  { re: /PAYROLL|DIR(ECT)? ?DEP|PAYCHECK|SALARY/i, store: 'Paycheck', category: 'Paycheck', moneyIn: true },
  { re: /VANGUARD|FIDELITY|SCHWAB|ROBINHOOD|BETTERMENT|WEALTHFRONT|E\s?\*?TRADE|ACORNS/i, store: 'Investment', category: 'Investment' },
  {
    re: /CARD SRVC PAYMENT|CRD ?PMT|CREDIT CA?RD|CRCARDPMT|EPAY|AUTOPAY|CHASE CARD|PAYMENT TO CHASE|AMEX|AMERICAN EXPRESS|CAPITAL ONE|DISCOVER|CITI CARD|CARDMEMBER/i,
    store: 'Credit card payment',
    category: 'Credit Card Payment',
  },
  { re: /ONLINE TRANSFER|TRANSFER (TO|FROM)|XFER/i, store: 'Transfer', category: 'Skip' },
]

/** Chase's own categories, as a last guess for Chase lines. */
const CHASE_GUESS: Record<string, string> = {
  groceries: 'Groceries',
  'food & drink': 'Dining',
  gas: 'Gas',
  travel: 'Travel',
  'health & wellness': 'Health Care',
  entertainment: 'Entertainment',
  'bills & utilities': 'Bills',
  shopping: 'Shopping',
  home: 'Household',
  'gifts & donations': 'Gifts',
  automotive: 'Gas',
  'fees & adjustments': 'Fees',
}

export function sortTx(tx: Tx, stores: Store[]): Sorted {
  const fix = tx.fix ?? {}
  const base = { personal: fix.personal ?? false, tags: fix.tags ?? [], note: fix.note ?? '' }
  const { via, rest, viaCategory } = splitVia(tx.raw)

  const bankRule = tx.account === 'Bank' ? BANK_RULES.find((r) => r.re.test(tx.raw) && (!r.moneyIn || tx.amount < 0)) : undefined
  const named = fix.store ? (stores.find((s) => s.name.toLowerCase() === fix.store!.toLowerCase()) ?? null) : null
  const matched = named ?? (bankRule ? null : (matchStore(rest, stores) ?? (via ? null : matchStore(tx.raw, stores))))
  const rule = RULES.find((r) => r.re.test(tx.raw))
  const person = tx.account === 'Venmo' ? venmoPerson(tx) : ''
  const store = fix.store || rule?.store || person || matched?.name || bankRule?.store || cleanName(rest)

  const out = (category: string | null, how: Sorted['how'], ask = false): Sorted => ({ ...tx, ...base, store, via, category, how, ask })
  if (fix.category) return out(fix.category, 'you')
  if (person) {
    const venmo = (category: string | null, how: Sorted['how'], ask = false): Sorted => ({ ...out(category, how, ask), via: 'Venmo' })
    // Already on the bank (or card) statement: paid from it, or money that went on to the bank. The bank line counts.
    if (tx.amount < 0 || paidFromOutside(tx)) return venmo('Skip', 'venmo')
    // Paid from the Venmo balance: never reaches the bank, so it's sorted here.
    return venmo(null, 'none', true)
  }
  // You wrote "return" in the card's memo (Chase): it's going back.
  if (tx.amount > 0 && RETURN_MEMO.test(tx.memo)) return out('Returns', 'rule')
  if (rule) return out(rule.category, 'rule')
  if (bankRule) return out(bankRule.category, 'bank')
  if (matched?.ask) return out(null, 'none', true)
  if (matched?.category) return out(matched.category, 'store')
  if (viaCategory) return out(viaCategory, 'app')
  const guess = CHASE_GUESS[tx.bankCategory.toLowerCase()]
  if (guess) return out(guess, 'chase')
  return out(null, 'none')
}

/** Money back on a card: a statement credit ("DINING CREDIT"), an offer or a refund. Card payments were skipped on import. */
export const isCredit = (t: Sorted) => t.account !== 'Bank' && t.account !== 'Venmo' && t.amount < 0 && t.how !== 'you' && t.how !== 'rule'

const NOT_A_NAME = new Set(['CREDIT', 'CREDITS', 'OFFER', 'STATEMENT', 'AMEX', 'MONTH', 'YEAR', 'REFUND', 'RETURN', 'PURCHASE', 'THE', 'AND', 'FOR', 'PAYMENT', 'ADJUSTMENT', 'COM', 'WWW', 'ANNUAL', 'MONTHLY'])
const wordsOf = (s: string) => norm(s).split(' ').filter((w) => w.length >= 3 && !/\d/.test(w) && !NOT_A_NAME.has(w))
const DAY = 86400000
const daysBefore = (later: string, earlier: string) => (Date.parse(later) - Date.parse(earlier)) / DAY

/**
 * Purchases a credit could be for, best first: on the same card, up to two
 * months before. A word in common ("PELOTON", or "DINING" for a Dining
 * purchase) counts most, then the same amount, then being closer in time.
 */
export function creditCandidates(credit: Sorted, rows: Sorted[]): { row: Sorted; score: number }[] {
  const words = wordsOf(credit.raw)
  const back = -credit.amount
  return rows
    .filter((r) => r.account === credit.account && r.amount > 0 && r.date <= credit.date && daysBefore(credit.date, r.date) <= 62)
    .map((r) => {
      const hay = new Set(norm(`${r.raw} ${r.store} ${r.category ?? ''}`).split(' '))
      let score = words.filter((w) => hay.has(w)).length * 3
      if (Math.abs(r.amount - back) < 0.005) score += 2
      else if (r.amount >= back) score += 0.5
      // A refund most likely is for something you marked as a return.
      if (r.category === 'Returns' || r.fix?.returning || r.fix?.splits?.some((s) => s.returning)) score += 1.5
      score -= daysBefore(credit.date, r.date) / 62
      return { row: r, score }
    })
    .sort((a, b) => b.score - a.score)
}

/** Sort every transaction, then give each credit the category (and family or personal) of the purchase it's for. */
export function sortAll(txs: Tx[], stores: Store[]): Sorted[] {
  const rows = txs.map((t) => sortTx(t, stores))
  const byId = new Map(rows.map((r) => [r.id, r]))
  return rows.map((r) => {
    if (!isCredit(r)) return r
    const chosen = r.fix?.creditFor
    const target = chosen === null ? null : chosen !== undefined ? (byId.get(chosen) ?? null) : (creditCandidates(r, rows).find((c) => c.score >= 2)?.row ?? null)
    // The card's own credits go in Credits; the purchase they're for is shown alongside.
    const statement = STATEMENT_CREDIT.test(r.raw)
    if (!target) return statement ? { ...r, category: 'Credits', how: 'credit', ask: false, credit: { for: null, guessed: chosen === undefined } } : { ...r, credit: { for: null, guessed: chosen === undefined } }
    return {
      ...r,
      category: statement ? 'Credits' : returnOf(target) > 0 ? 'Returns' : target.category,
      how: 'credit',
      ask: false,
      personal: r.fix?.personal ?? target.personal,
      tags: r.fix?.tags?.length ? r.fix.tags : target.tags,
      credit: { for: target.id, guessed: chosen === undefined },
    }
  })
}

/** How much of a purchase is being returned: ticked items, a part, or all of it (Returns). */
export function returnOf(r: Sorted): number {
  if (r.amount <= 0) return 0
  if (r.category === 'Returns' && !r.fix?.splits?.some((s) => s.returning) && !r.fix?.returning?.amount) return r.amount
  const items = (r.fix?.splits ?? []).filter((s) => s.returning).reduce((n, s) => n + s.amount, 0)
  return cents(Math.min(r.amount, items + (r.fix?.returning?.amount ?? 0)))
}

/**
 * For totals: a split purchase becomes one line per item plus what's left
 * (in the purchase's own category). Everything else stays as it is.
 */
export function partsOf(rows: Sorted[]): Sorted[] {
  return rows.flatMap((r) => {
    const owed = r.fix?.owed
    const splits = [
      // The part someone owes you isn't your spending.
      ...(owed?.who.trim() && owed.amount > 0 && r.amount > 0 && r.category !== 'Owed to me' ? [{ item: `${owed.who.trim()} owes`, category: 'Owed to me', amount: Math.min(owed.amount, r.amount) }] : []),
      // The part being returned (not split out as an item) isn't spending, unless the money never comes back.
      ...(r.fix?.returning?.amount && r.amount > 0 && r.category !== 'Returns' ? [{ item: 'returning', category: 'Returns', amount: Math.min(r.fix.returning.amount, r.amount) }] : []),
      ...(r.fix?.splits ?? []).map((s) => (s.returning ? { ...s, category: 'Returns' } : s)),
    ].filter((s) => s.amount)
    if (!splits.length) return [r]
    const parts: Sorted[] = splits.map((s, i) => ({ ...r, id: `${r.id}#${i + 1}`, amount: s.amount, category: s.category, note: s.item, how: 'you', ask: false }))
    const rest = cents(r.amount - splits.reduce((n, s) => n + s.amount, 0))
    return rest !== 0 ? [...parts, { ...r, id: `${r.id}#rest`, amount: rest }] : parts
  })
}

export const monthOf = (date: string) => date.slice(0, 7)

/** Spending (sorted or not), as opposed to income or skipped lines. */
export const isSpend = (t: Sorted) => t.category === null || categoryOf(t.category)!.kind === 'spend'

const cents = (n: number) => Math.round(n * 100) / 100 + 0

/** Family totals per category for one month ('YYYY-MM'), for uploading. Unsorted lines count as Other. */
export function familyTotals(rows: Sorted[], month: string): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const t of rows) {
    if (monthOf(t.date) !== month || t.personal || !isSpend(t)) continue
    const c = t.category ?? 'Other'
    totals[c] = cents((totals[c] ?? 0) + t.amount)
  }
  for (const k of Object.keys(totals)) if (totals[k] === 0) delete totals[k]
  return totals
}

/** Sum of amounts. */
export const sum = (rows: { amount: number }[]) => cents(rows.reduce((n, t) => n + t.amount, 0))

/** Totals by a key, biggest first. */
export function totalsBy<T extends { amount: number }>(rows: T[], key: (t: T) => string | null): { key: string; amount: number; count: number }[] {
  const map = new Map<string, { amount: number; count: number }>()
  for (const t of rows) {
    const k = key(t)
    if (!k) continue
    const v = map.get(k) ?? { amount: 0, count: 0 }
    v.amount += t.amount
    v.count++
    map.set(k, v)
  }
  return [...map].map(([k, v]) => ({ key: k, amount: cents(v.amount), count: v.count })).sort((a, b) => b.amount - a.amount)
}

/** "#Mom, sister" → ['Mom', 'Sister']: no #, first letter capitalised, no repeats. */
export function parseTags(text: string): string[] {
  const out: string[] = []
  for (const part of text.split(/[,\s]+/)) {
    const t = part.replace(/^#+/, '').trim().slice(0, 30)
    if (!t) continue
    const tag = t.charAt(0).toUpperCase() + t.slice(1)
    if (!out.some((o) => o.toLowerCase() === tag.toLowerCase())) out.push(tag)
  }
  return out
}

/** Months 'YYYY-MM' that have any transactions, newest first. */
export const monthsIn = (rows: { date: string }[]) => [...new Set(rows.map((t) => monthOf(t.date)))].sort().reverse()
