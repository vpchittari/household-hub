import { returnOf, type Sorted } from './sort'

/**
 * Money people owe you. A purchase (or part of one) can be marked "owed by"
 * someone; money they send back (a Zelle or Venmo in) is marked "paid back"
 * and split across what they owe. Paid outside the cards (cash) can be noted
 * on the purchase itself. All of it is worked out from the transactions'
 * fixes, so it stays on this Mac.
 */

export type Payment = { date: string; amount: number; from: string | null; how: string }

export type Debt = {
  row: Sorted
  /** How much of the purchase they owe. */
  owed: number
  /** Payments put towards it, oldest first: from a transaction (its id in `from`) or noted by hand. */
  payments: Payment[]
  paid: number
  left: number
  state: 'pending' | 'partly' | 'paid'
}

export type Person = {
  who: string
  debts: Debt[]
  owed: number
  paid: number
  left: number
  /** Money they sent that isn't put towards anything yet. */
  unapplied: number
  /** Their paid-back transactions. */
  paybacks: Sorted[]
}

const cents = (n: number) => Math.round(n * 100) / 100 + 0
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Everyone who owes (or owed) you something, most still owed first. */
export function people(rows: Sorted[]): Person[] {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const map = new Map<string, Person>()
  const person = (who: string) => {
    const key = who.trim().toLowerCase()
    let p = map.get(key)
    if (!p) map.set(key, (p = { who: who.trim(), debts: [], owed: 0, paid: 0, left: 0, unapplied: 0, paybacks: [] }))
    return p
  }

  const debts = new Map<string, Debt>()
  for (const r of rows) {
    const o = r.fix?.owed
    if (!o?.who.trim() || !(o.amount > 0)) continue
    const owed = cents(Math.min(o.amount, Math.max(r.amount, 0)))
    const payments: Payment[] = (o.paid ?? []).map((p) => ({ date: p.date, amount: p.amount, from: null, how: p.note || 'paid outside the cards' }))
    const d: Debt = { row: r, owed, payments, paid: 0, left: owed, state: 'pending' }
    debts.set(r.id, d)
    person(o.who).debts.push(d)
  }

  for (const r of rows) {
    const back = r.fix?.repays
    if (!back?.who.trim()) continue
    const p = person(back.who)
    p.paybacks.push(r)
    let used = 0
    for (const item of back.items) {
      const d = debts.get(item.for)
      if (!d || !(item.amount > 0) || !byId.has(item.for)) continue
      d.payments.push({ date: r.date, amount: item.amount, from: r.id, how: r.store })
      used += item.amount
    }
    p.unapplied = cents(p.unapplied + Math.max(0, -r.amount - used))
  }

  for (const p of map.values()) {
    for (const d of p.debts) {
      d.payments.sort((a, b) => a.date.localeCompare(b.date))
      d.paid = cents(d.payments.reduce((n, x) => n + x.amount, 0))
      d.left = cents(Math.max(0, d.owed - d.paid))
      d.state = d.left === 0 ? 'paid' : d.paid > 0 ? 'partly' : 'pending'
    }
    p.debts.sort((a, b) => a.row.date.localeCompare(b.row.date))
    p.paybacks.sort((a, b) => a.date.localeCompare(b.date))
    p.owed = cents(p.debts.reduce((n, d) => n + d.owed, 0))
    p.paid = cents(p.debts.reduce((n, d) => n + d.paid, 0))
    p.left = cents(p.debts.reduce((n, d) => n + d.left, 0))
  }
  return [...map.values()].sort((a, b) => b.left - a.left || a.who.localeCompare(b.who))
}

/**
 * How to split a payment across what someone owes: oldest first, each up
 * to what's left on it. `exclude` is the payment itself, so editing it
 * doesn't count what it already paid.
 */
export function splitPayment(rows: Sorted[], who: string, amount: number, exclude?: string): { for: string; amount: number }[] {
  const others = exclude ? rows.map((r) => (r.id === exclude ? { ...r, fix: { ...r.fix, repays: undefined } } : r)) : rows
  const p = people(others).find((x) => same(x.who, who))
  const out: { for: string; amount: number }[] = []
  let rest = cents(amount)
  for (const d of p?.debts ?? []) {
    if (rest <= 0) break
    if (d.left <= 0) continue
    const take = cents(Math.min(rest, d.left))
    out.push({ for: d.row.id, amount: take })
    rest = cents(rest - take)
  }
  return out
}

export type PendingReturn = {
  row: Sorted
  /** What's going back: item names, or the store if it's the whole thing. */
  items: string[]
  amount: number
  /** Refunds matched to it on the card, and ones noted by hand. */
  refunds: Payment[]
  refunded: number
  left: number
  state: 'pending' | 'partly' | 'paid'
}

/** Everything you're returning, waiting for its money first, oldest first. */
export function returns(rows: Sorted[]): PendingReturn[] {
  const out: PendingReturn[] = []
  for (const r of rows) {
    const amount = returnOf(r)
    if (!amount) continue
    const items = (r.fix?.splits ?? []).filter((s) => s.returning).map((s) => s.item || s.category)
    // A part not split out as an item, or the whole thing.
    if (r.fix?.returning?.amount || !items.length) items.push(items.length ? 'part of it' : r.note || r.memo || (amount < r.amount ? 'part of it' : 'all of it'))
    const refunds: Payment[] = [
      ...rows.filter((x) => x.credit?.for === r.id && x.category === 'Returns').map((x) => ({ date: x.date, amount: -x.amount, from: x.id, how: x.store })),
      ...(r.fix?.returning?.refunded ?? []).map((p) => ({ date: p.date, amount: p.amount, from: null, how: p.note || 'noted by hand' })),
    ].sort((a, b) => a.date.localeCompare(b.date))
    const refunded = cents(refunds.reduce((n, p) => n + p.amount, 0))
    const left = cents(Math.max(0, amount - refunded))
    out.push({ row: r, items, amount, refunds, refunded, left, state: left === 0 ? 'paid' : refunded > 0 ? 'partly' : 'pending' })
  }
  return out.sort((a, b) => Number(a.left === 0) - Number(b.left === 0) || a.row.date.localeCompare(b.row.date))
}
