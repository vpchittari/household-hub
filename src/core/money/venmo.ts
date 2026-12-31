import type { Tx } from './csv'

/**
 * Venmo notes for the bank. The bank statement only says "VENMO PAYMENT" or
 * "VENMO CASHOUT"; the Venmo statement says who and what for. This finds
 * the Venmo side of each bank line and writes it as a note:
 *
 *   - money out from the bank: the Venmo payment of the same amount a few
 *     days before ("Venmo to Jake: moving");
 *   - money into the bank: the Venmo transfer of the same amount a few days
 *     before, and the Venmo payments it was made of: back to the previous
 *     transfer, or until they add up ("Venmo $1,000: Dec 10 Sister $300
 *     “tickets” · Dec 9 Friend $700").
 *
 * Notes are only suggestions to write; the caller keeps any note you wrote.
 */

const DAY = 86400000
const daysAfter = (later: string, earlier: string) => (Date.parse(later) - Date.parse(earlier)) / DAY
const same = (a: number, b: number) => Math.abs(a - b) < 0.005
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const day = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`
const dollars = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

export const isVenmoTransfer = (t: Tx) => t.account === 'Venmo' && /^VENMO TRANSFER (TO|FROM) BANK$/.test(t.raw)
/** The other person on a Venmo payment, as written ("VENMO TO JAKE" → "Jake"). */
export const venmoPerson = (t: Tx) =>
  (t.raw.match(/^VENMO (?:TO|FROM) (.+)$/)?.[1] ?? '')
    .toLowerCase()
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase())
/** Paid from the bank or a card (so it's on that statement too), not from the Venmo balance. */
export const paidFromOutside = (t: Tx) => t.amount > 0 && !!t.source && !/venmo balance/i.test(t.source)

export function venmoNotes(txs: Tx[]): Map<string, string> {
  const notes = new Map<string, string>()
  const venmo = txs.filter((t) => t.account === 'Venmo').sort((a, b) => a.date.localeCompare(b.date))
  if (!venmo.length) return notes
  const payments = venmo.filter((t) => !isVenmoTransfer(t))
  const transfers = venmo.filter((t) => isVenmoTransfer(t) && t.amount > 0)
  const used = new Set<string>()
  const bankLines = txs.filter((t) => t.account !== 'Venmo' && /VENMO/i.test(t.raw)).sort((a, b) => a.date.localeCompare(b.date))

  for (const b of bankLines) {
    if (b.amount > 0) {
      // Paid from the bank through Venmo.
      const v = payments.find((p) => !used.has(p.id) && paidFromOutside(p) && same(p.amount, b.amount) && daysAfter(b.date, p.date) >= -1 && daysAfter(b.date, p.date) <= 5)
      if (!v) continue
      used.add(v.id)
      notes.set(b.id, `Venmo to ${venmoPerson(v)}${v.memo ? `: ${v.memo}` : ''}`)
      continue
    }
    // Money moved from Venmo into the bank.
    const target = -b.amount
    const t = transfers.find((x) => !used.has(x.id) && same(x.amount, target) && daysAfter(b.date, x.date) >= -1 && daysAfter(b.date, x.date) <= 7)
    if (!t) continue
    used.add(t.id)
    const previous = transfers.filter((x) => x.id !== t.id && x.date < t.date).at(-1)
    // Newest first: what came in (and anything paid from the balance) since the previous transfer.
    const window = payments.filter((p) => !paidFromOutside(p) && p.date <= t.date && (!previous || p.date > previous.date)).reverse()
    const picked: Tx[] = []
    let total = 0
    for (const p of window) {
      picked.push(p)
      total += -p.amount
      if (total >= target - 0.005) break
    }
    if (!picked.length) continue
    const parts = picked.map((p) => `${day(p.date)} ${venmoPerson(p) || 'someone'} ${p.amount > 0 ? '−' : ''}${dollars(Math.abs(p.amount))}${p.memo ? ` “${p.memo}”` : ''}`)
    notes.set(b.id, `Venmo ${dollars(target)}: ${parts.join(' · ')}${same(total, target) ? '' : ` (adds up to ${dollars(total)})`}`)
  }
  return notes
}
