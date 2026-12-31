import { categoryOf } from './categories'
import { sum, type Sorted } from './sort'

/**
 * Card statements: which days a statement covers, and how to pay it: the
 * family part from the joint account, the personal part from your own, and
 * what's owed to you, waiting on a return or not sorted yet.
 */

export type Cycle = { from: string; to: string; open: boolean }

const iso = (y: number, m: number, d: number) => {
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate() // m is 1-12 here; day 0 of the next month
  return `${y}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
}
const nextDay = (date: string) => new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10)

/** The statement closing on `closeDay` of a month ('YYYY-MM'): from the day after last month's closing. */
export function cycleEnding(closeDay: number, month: string): Omit<Cycle, 'open'> {
  const [y, m] = month.split('-').map(Number)
  const prev = m === 1 ? iso(y - 1, 12, closeDay) : iso(y, m - 1, closeDay)
  return { from: nextDay(prev), to: iso(y, m, closeDay) }
}

/** The statement still open today, then the last `n` closed ones, newest first. */
export function recentCycles(closeDay: number, today: string, n = 6): Cycle[] {
  let [y, m] = today.slice(0, 7).split('-').map(Number)
  // The open statement closes this month, or next month if this month's closing day has passed.
  if (today > iso(y, m, closeDay)) [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1]
  const out: Cycle[] = []
  for (let i = 0; i <= n; i++) {
    out.push({ ...cycleEnding(closeDay, `${y}-${String(m).padStart(2, '0')}`), open: i === 0 })
    ;[y, m] = m === 1 ? [y - 1, 12] : [y, m - 1]
  }
  return out
}

export type Breakdown = {
  /** Everything on the statement: purchases less credits and refunds. */
  total: number
  /** Pay from the joint account. */
  family: number
  /** Pay from your own account. */
  personal: number
  /** You paid for someone; they owe you. */
  owed: number
  /** Being returned; the refund should come back. */
  returns: number
  /** Not sorted yet: sort these first. */
  unsorted: number
  unsortedCount: number
  /** Anything else (Skip, transfers…). */
  other: number
}

/** How a card's statement splits up. Takes `parts` (split purchases broken into items). */
export function breakdown(parts: Sorted[], account: string, from: string, to: string): Breakdown {
  const lines = parts.filter((r) => r.account === account && r.date >= from && r.date <= to)
  const sorted = lines.filter((r) => r.category !== null)
  const spend = sorted.filter((r) => categoryOf(r.category)!.kind === 'spend')
  const unsorted = lines.filter((r) => r.category === null)
  const owed = sorted.filter((r) => r.category === 'Owed to me')
  const returns = sorted.filter((r) => r.category === 'Returns')
  const family = sum(spend.filter((r) => !r.personal))
  const personal = sum(spend.filter((r) => r.personal))
  const total = sum(lines)
  return {
    total,
    family,
    personal,
    owed: sum(owed),
    returns: sum(returns),
    unsorted: sum(unsorted),
    unsortedCount: unsorted.length,
    other: sum(sorted.filter((r) => categoryOf(r.category)!.kind !== 'spend' && r.category !== 'Owed to me' && r.category !== 'Returns')),
  }
}
