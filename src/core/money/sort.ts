import { categoryOf } from './categories'
import type { Tx } from './csv'
import { cleanName, matchStore, splitVia, type Store } from './stores'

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
  how: 'you' | 'store' | 'app' | 'bank' | 'chase' | 'none'
  /** The store says always ask (Venmo, Wawa) and you haven't said yet. */
  ask: boolean
}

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
}

export function sortTx(tx: Tx, stores: Store[]): Sorted {
  const fix = tx.fix ?? {}
  const base = { personal: fix.personal ?? false, tags: fix.tags ?? [], note: fix.note ?? '' }
  const { via, rest, viaCategory } = splitVia(tx.raw)

  const bankRule = tx.account === 'Bank' ? BANK_RULES.find((r) => r.re.test(tx.raw) && (!r.moneyIn || tx.amount < 0)) : undefined
  const named = fix.store ? (stores.find((s) => s.name.toLowerCase() === fix.store!.toLowerCase()) ?? null) : null
  const matched = named ?? (bankRule ? null : (matchStore(rest, stores) ?? (via ? null : matchStore(tx.raw, stores))))
  const store = fix.store || matched?.name || bankRule?.store || cleanName(rest)

  const out = (category: string | null, how: Sorted['how'], ask = false): Sorted => ({ ...tx, ...base, store, via, category, how, ask })
  if (fix.category) return out(fix.category, 'you')
  if (bankRule) return out(bankRule.category, 'bank')
  if (matched?.ask) return out(null, 'none', true)
  if (matched?.category) return out(matched.category, 'store')
  if (viaCategory) return out(viaCategory, 'app')
  const guess = CHASE_GUESS[tx.bankCategory.toLowerCase()]
  if (guess) return out(guess, 'chase')
  return out(null, 'none')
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
