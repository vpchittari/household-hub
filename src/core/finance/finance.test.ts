import { describe, expect, it } from 'vitest'
import type { BudgetLine, BudgetMonth, CardStatement, FinanceBill, FinanceCard, FinanceMove, FinancePaid } from '../../lib/database.types'
import { budgetUse, cardsDue, dayOf, dueThisMonth, estimateChecking, jarTotals, nextPayDay, payDates, statementFor, stillToPay } from './finance'

const H = 'h1'
const move = (account: 'checking' | 'savings', amount: number, moved_on: string, jar_id: string | null = null): FinanceMove => ({ id: `${account}${amount}${moved_on}`, household_id: H, account, jar_id, amount, note: null, moved_on, created_at: `${moved_on}T12:00:00Z`, created_by: null })
const paid = (kind: 'card' | 'bill', ref_id: string, month: string, amount: number, from_joint: number, paid_on: string, created_at = `${paid_on}T08:00:00Z`): FinancePaid => ({ id: `${ref_id}${month}`, household_id: H, kind, ref_id, month, amount, from_joint, paid_on, created_at, created_by: null })

describe('pay and joint checking', () => {
  const alex = { id: 'p1', household_id: H, member_id: 'alex', amount: 2400, every_days: 14 as const, pay_on: '2026-12-25' }
  const sam = { id: 'p2', household_id: H, member_id: 'sam', amount: 750, every_days: 7 as const, pay_on: '2027-01-08' }

  it('works out pay days from any one of them, forwards and back', () => {
    expect(payDates(alex, '2027-01-01', '2027-02-05')).toEqual(['2027-01-08', '2027-01-22', '2027-02-05'])
    expect(payDates(sam, '2026-12-20', '2027-01-08')).toEqual(['2026-12-25', '2027-01-01', '2027-01-08'])
    expect(nextPayDay(alex, '2027-01-08')).toBe('2027-01-22')
    expect(nextPayDay(sam, '2027-01-07')).toBe('2027-01-08')
  })

  it('estimates checking: set balance + pay + one-offs − what was paid from it (not savings)', () => {
    const est = estimateChecking(
      { household_id: H, balance: 1200, balance_on: '2027-01-01', updated_at: '2027-01-01T09:00:00Z' },
      [alex, sam],
      [move('checking', -40, '2027-01-03'), move('checking', 100, '2026-12-30'), move('savings', 30, '2027-01-02', 'jar')],
      [paid('bill', 'rent', '2027-01-01', 1850, 1850, '2027-01-01'), paid('card', 'prime', '2027-01-01', 300, 275, '2027-01-09')],
      '2027-01-10',
    )!
    // + Alex Jan 8 (2400) + Sam Jan 8 (750) − 40; rent paid on the day the balance was set doesn't count twice.
    expect(est.balance).toBe(1200 + 2400 + 750 - 40 - 275)
    expect(est.pay.map((p) => p.date)).toEqual(['2027-01-08', '2027-01-08'])
    // On the day you set it: only what you add after setting it counts.
    const sameDay = estimateChecking(
      { household_id: H, balance: 500, balance_on: '2027-01-01', updated_at: '2027-01-01T10:00:00Z' },
      [],
      [{ ...move('checking', -40, '2027-01-01'), created_at: '2027-01-01T12:00:00Z' }, { ...move('checking', -5, '2027-01-01'), created_at: '2027-01-01T09:00:00Z' }],
      [paid('bill', 'net', '2027-01-01', 90, 90, '2027-01-01', '2027-01-01T11:00:00Z')],
      '2027-01-01',
    )!
    expect(sameDay.balance).toBe(500 - 40 - 90)
    expect(estimateChecking(null, [], [], [], '2027-01-10')).toBeNull()
  })
})

describe('cards and bills', () => {
  const prime: FinanceCard = { id: 'prime', household_id: H, name: 'Prime', owner_id: 'alex', due_day: 17, autopay: false, created_at: '' }
  const reserve: FinanceCard = { ...prime, id: 'reserve', name: 'Reserve', due_day: 6 }
  const statement = (card_name: string, period_to: string, total: number, family: number): CardStatement => ({ household_id: H, card_name, period_from: '', period_to, total, family, personal: total - family, owed: 0, returns: 0, unsorted: 0, uploaded_by: null, uploaded_at: '' })
  const statements = [statement('Prime', '2026-11-22', 210, 200), statement('prime', '2026-12-22', 300, 275), statement('Reserve', '2026-12-09', 130, 100)]

  it('finds the month’s due date, short months included', () => {
    expect(dayOf('2027-02', 31)).toBe('2027-02-28')
    expect(dueThisMonth('card', 'prime', 17, [], '2027-01-10')).toMatchObject({ due: '2027-01-17', month: '2027-01-01', paid: null, days: 7, next: '2027-02-17' })
    expect(dueThisMonth('card', 'reserve', 6, [], '2027-01-10').days).toBe(-4)
  })

  it('matches a card to the statement that closed before it was due', () => {
    expect(statementFor(prime, statements, '2027-01-17')?.total).toBe(300)
    expect(statementFor(prime, statements, '2026-12-17')?.total).toBe(210)
    expect(statementFor(prime, statements, '2027-04-17')).toBeNull()
  })

  it('lists cards soonest unpaid first, and adds up what’s still to pay from joint', () => {
    const p = [paid('card', 'reserve', '2027-01-01', 130, 100, '2027-01-05')]
    const due = cardsDue([prime, reserve], statements, p, '2027-01-10')
    expect(due.map((d) => [d.card.name, !!d.paid, d.statement?.family])).toEqual([
      ['Prime', false, 275],
      ['Reserve', true, 100],
    ])
    const rent: FinanceBill = { id: 'rent', household_id: H, name: 'Rent', emoji: '🏠', amount: 1850, due_day: 1, created_at: '' }
    const comcast: FinanceBill = { ...rent, id: 'comcast', name: 'Comcast', amount: 90, due_day: 8 }
    expect(stillToPay([rent, comcast], due, [...p, paid('bill', 'rent', '2027-01-01', 1850, 1850, '2027-01-01')], '2027-01-10')).toBe(90 + 275)
  })
})

describe('budget and savings', () => {
  it('adds up each budget line from both people’s uploads for the month', () => {
    const line = (name: string, money_category: string, amount: number): BudgetLine => ({ id: name, household_id: H, name, emoji: null, money_category, amount, created_at: '' })
    const up = (member_id: string, month: string, category: string, amount: number): BudgetMonth => ({ household_id: H, member_id, month, category, amount, uploaded_at: '' })
    const use = budgetUse(
      [line('Groceries', 'Groceries', 400), line('Eating out', 'Dining', 300)],
      [up('alex', '2027-01-01', 'Groceries', 190), up('sam', '2027-01-01', 'groceries', 122), up('alex', '2027-01-01', 'Dining', 342), up('alex', '2026-12-01', 'Dining', 999)],
      '2027-01',
    )
    expect(use.map((u) => [u.line.name, u.spent, u.left, u.byMember])).toEqual([
      ['Groceries', 312, 88, { alex: 190, sam: 122 }],
      ['Eating out', 342, -42, { alex: 342 }],
    ])
  })

  it('totals each jar and joint savings, starting at $0', () => {
    const jar = (id: string, goal: number | null) => ({ id, household_id: H, name: id, emoji: null, goal, created_at: '' })
    expect(jarTotals([jar('travel', 1000)], []).total).toBe(0)
    const { jars, total } = jarTotals([jar('travel', 1000), jar('gifts', null)], [move('savings', 30, '2027-01-01', 'travel'), move('savings', 400, '2027-01-05', 'travel'), move('savings', -30, '2027-01-06', 'travel'), move('savings', 30, '2027-01-02', 'gifts'), move('checking', 999, '2027-01-02')])
    expect(jars.map((j) => [j.jar.id, j.total, j.share])).toEqual([
      ['travel', 400, 0.4],
      ['gifts', 30, 0],
    ])
    expect(total).toBe(430)
    expect(jars[0].lastMove?.amount).toBe(-30)
  })
})
