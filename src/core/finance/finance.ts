import type { BudgetLine, BudgetMonth, CardStatement, FinanceBill, FinanceCard, FinanceChecking, FinanceMove, FinancePaid, FinancePay, SavingsJar } from '../../lib/database.types'

/**
 * Finance sums. Dates are 'YYYY-MM-DD' strings in the household's own time
 * (no time zones); amounts may arrive from Postgres as strings, so every
 * sum goes through `n()`.
 */

const DAY = 86400000
const t = (d: string) => Date.parse(`${d}T00:00:00Z`)
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export const addDays = (d: string, days: number) => iso(t(d) + days * DAY)
export const daysBetween = (from: string, to: string) => Math.round((t(to) - t(from)) / DAY)
const n = (v: number | string | null | undefined) => Number(v ?? 0)
const cents = (v: number) => Math.round(v * 100) / 100 + 0
/** 'YYYY-MM' → 'YYYY-MM-01' */
export const monthStart = (d: string) => `${d.slice(0, 7)}-01`
/** A day of a month ('YYYY-MM'), moved back to the last day if the month is short (the 31st in February). */
export function dayOf(month: string, day: number) {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${month.slice(0, 7)}-${String(Math.min(day, last)).padStart(2, '0')}`
}
export const nextMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}

// ---------------------------------------------------------------------------
// Pay and joint checking
// ---------------------------------------------------------------------------

/** Pay dates after `after`, up to and including `until`. */
export function payDates(pay: Pick<FinancePay, 'pay_on' | 'every_days'>, after: string, until: string): string[] {
  const step = pay.every_days * DAY
  const first = t(pay.pay_on)
  const out: string[] = []
  for (let k = Math.floor((t(after) - first) / step) + 1; first + k * step <= t(until); k++) out.push(iso(first + k * step))
  return out
}

/** The next pay day after today. */
export const nextPayDay = (pay: Pick<FinancePay, 'pay_on' | 'every_days'>, today: string) => payDates(pay, today, addDays(today, pay.every_days))[0]

export type CheckingEstimate = {
  balance: number
  /** What went into it since you set the balance. */
  pay: { date: string; amount: number; member_id: string }[]
  moves: FinanceMove[]
  paid: FinancePaid[]
}

/**
 * Today's joint checking, estimated: the balance you set, plus pay since
 * then, plus or minus one-off amounts, less what was marked paid from it.
 * Savings jars don't come into it: that's joint savings.
 */
export function estimateChecking(set: FinanceChecking | null, pays: FinancePay[], moves: FinanceMove[], paid: FinancePaid[], today: string): CheckingEstimate | null {
  if (!set) return null
  const since = set.balance_on
  const pay = pays.flatMap((p) => payDates(p, since, today).map((date) => ({ date, amount: n(p.amount), member_id: p.member_id })))
  // After the day you set it; or on that day, if added after you set it (the balance already had the rest).
  const counts = (d: string, added: string) => d <= today && (d > since || (d === since && added > set.updated_at))
  const mine = moves.filter((m) => m.account === 'checking' && counts(m.moved_on, m.created_at))
  const out = paid.filter((p) => n(p.from_joint) > 0 && counts(p.paid_on, p.created_at))
  const balance = cents(n(set.balance) + pay.reduce((s, p) => s + p.amount, 0) + mine.reduce((s, m) => s + n(m.amount), 0) - out.reduce((s, p) => s + n(p.from_joint), 0))
  return { balance, pay: pay.sort((a, b) => b.date.localeCompare(a.date)), moves: mine, paid: out }
}

// ---------------------------------------------------------------------------
// Cards and bills
// ---------------------------------------------------------------------------

export type Due = {
  /** This month's due date. */
  due: string
  /** 'YYYY-MM-01': the month it's for (what "paid" is recorded against). */
  month: string
  /** Marked paid for this month. */
  paid: FinancePaid | null
  /** Days until it's due (minus = late). */
  days: number
  /** The next due date after this one. */
  next: string
}

/** Where a monthly payment due on `dueDay` stands this month. */
export function dueThisMonth(kind: 'card' | 'bill', id: string, dueDay: number, paid: FinancePaid[], today: string): Due {
  const month = today.slice(0, 7)
  const due = dayOf(month, dueDay)
  return {
    due,
    month: `${month}-01`,
    paid: paid.find((p) => p.kind === kind && p.ref_id === id && p.month === `${month}-01`) ?? null,
    days: daysBetween(today, due),
    next: dayOf(nextMonth(month), dueDay),
  }
}

/** The statement a payment due on `due` is for: the latest that closed before it (within ~6 weeks). */
export function statementFor(card: Pick<FinanceCard, 'name'>, statements: CardStatement[], due: string): CardStatement | null {
  return (
    statements
      .filter((s) => s.card_name.toLowerCase() === card.name.toLowerCase() && s.period_to < due && daysBetween(s.period_to, due) <= 45)
      .sort((a, b) => b.period_to.localeCompare(a.period_to))[0] ?? null
  )
}

export type CardDue = Due & { card: FinanceCard; statement: CardStatement | null }

/** Every card, with this month's due date, statement and whether it's paid; soonest unpaid first. */
export function cardsDue(cards: FinanceCard[], statements: CardStatement[], paid: FinancePaid[], today: string): CardDue[] {
  return cards
    .map((card) => {
      const d = dueThisMonth('card', card.id, card.due_day, paid, today)
      return { ...d, card, statement: statementFor(card, statements, d.due) }
    })
    .sort((a, b) => Number(!!a.paid) - Number(!!b.paid) || a.due.localeCompare(b.due))
}

/** What's still to come out of joint checking this month: unpaid bills, and the family part of unpaid cards. */
export function stillToPay(bills: FinanceBill[], cards: CardDue[], paid: FinancePaid[], today: string): number {
  const billsLeft = bills.filter((b) => !dueThisMonth('bill', b.id, b.due_day, paid, today).paid).reduce((s, b) => s + n(b.amount), 0)
  const cardsLeft = cards.filter((c) => !c.paid && c.statement).reduce((s, c) => s + n(c.statement!.family), 0)
  return cents(billsLeft + cardsLeft)
}

// ---------------------------------------------------------------------------
// Budget
// ---------------------------------------------------------------------------

export type BudgetUse = { line: BudgetLine; spent: number; left: number; byMember: Record<string, number>; share: number }

/** Each budget line's spending in a month ('YYYY-MM'), from everyone's Money uploads. */
export function budgetUse(lines: BudgetLine[], uploads: BudgetMonth[], month: string): BudgetUse[] {
  return lines.map((line) => {
    const rows = uploads.filter((u) => u.month === `${month.slice(0, 7)}-01` && u.category.toLowerCase() === line.money_category.toLowerCase())
    const byMember: Record<string, number> = {}
    for (const r of rows) byMember[r.member_id] = cents((byMember[r.member_id] ?? 0) + n(r.amount))
    const spent = cents(rows.reduce((s, r) => s + n(r.amount), 0))
    return { line, spent, left: cents(n(line.amount) - spent), byMember, share: n(line.amount) ? spent / n(line.amount) : 0 }
  })
}

/** The three to start with, matched to the Money app's categories. */
export const STARTER_BUDGET = [
  { name: 'Groceries', emoji: '🛒', money_category: 'Groceries', amount: 400 },
  { name: 'Food delivery', emoji: '🛵', money_category: 'Food Delivery', amount: 250 },
  { name: 'Eating out', emoji: '🍽️', money_category: 'Dining', amount: 300 },
]

// ---------------------------------------------------------------------------
// Savings jars (joint savings)
// ---------------------------------------------------------------------------

export type JarTotal = { jar: SavingsJar; total: number; goal: number | null; share: number; lastMove: FinanceMove | null }

/** How much is in each jar, and in joint savings altogether. */
export function jarTotals(jars: SavingsJar[], moves: FinanceMove[]): { jars: JarTotal[]; total: number } {
  const list = jars.map((jar) => {
    const mine = moves.filter((m) => m.account === 'savings' && m.jar_id === jar.id)
    const total = cents(mine.reduce((s, m) => s + n(m.amount), 0))
    const goal = jar.goal === null ? null : n(jar.goal)
    const lastMove = [...mine].sort((a, b) => b.moved_on.localeCompare(a.moved_on) || b.created_at.localeCompare(a.created_at))[0] ?? null
    return { jar, total, goal, share: goal ? Math.max(0, Math.min(1, total / goal)) : 0, lastMove }
  })
  return { jars: list, total: cents(list.reduce((s, j) => s + j.total, 0)) }
}
