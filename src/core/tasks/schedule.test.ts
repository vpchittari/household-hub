import { describe, expect, it } from 'vitest'
import { describeInterval, describeStatus, getPriority, getStatus, sortByPriority, type Schedulable } from './schedule'

// Local times (the phone's clock), so tests read naturally.
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min)
const iso = (date: Date) => date.toISOString()
const NOW = at(2026, 12, 5, 9, 0) // Sat 5 Dec 2026, 9:00 am

function task(value: number, unit: Schedulable['interval_unit'], lastDone: Date | null): Schedulable {
  return { interval_value: value, interval_unit: unit, last_done_at: lastDone ? iso(lastDone) : null }
}

describe('getStatus (day-based)', () => {
  it('treats a never-done task as not done yet', () => {
    expect(getStatus(task(1, 'days', null), NOW)).toEqual({ kind: 'never' })
  })

  it('uses calendar days: a daily chore done late last night is due today', () => {
    expect(getStatus(task(1, 'days', at(2026, 12, 4, 23, 30)), NOW)).toEqual({ kind: 'due' })
  })

  it('shows done today for something done this morning', () => {
    expect(getStatus(task(1, 'days', at(2026, 12, 5, 7, 0)), NOW)).toEqual({ kind: 'done-today' })
  })

  it('counts overdue days', () => {
    // Daily, last done 3 days ago: was due 2 days ago.
    expect(getStatus(task(1, 'days', at(2026, 12, 2)), NOW)).toEqual({ kind: 'overdue', by: 2, unit: 'days' })
  })

  it('counts days until the next one', () => {
    expect(getStatus(task(2, 'weeks', at(2026, 12, 1)), NOW)).toEqual({ kind: 'upcoming', in: 10, unit: 'days' })
  })

  it('handles months by the calendar', () => {
    expect(getStatus(task(1, 'months', at(2026, 11, 5)), NOW)).toEqual({ kind: 'due' })
    expect(getStatus(task(1, 'months', at(2026, 11, 6)), NOW)).toEqual({ kind: 'upcoming', in: 1, unit: 'days' })
  })
})

describe('getStatus (hour-based)', () => {
  it('counts hours until due and hours overdue', () => {
    expect(getStatus(task(4, 'hours', at(2026, 12, 5, 7, 0)), NOW)).toEqual({ kind: 'upcoming', in: 2, unit: 'hours' })
    expect(getStatus(task(3, 'hours', at(2026, 12, 5, 4, 0)), NOW)).toEqual({ kind: 'overdue', by: 2, unit: 'hours' })
  })
})

describe('getPriority', () => {
  it('matches the plan example: bedsheets every 14 days, last washed 28 days ago = 2.0', () => {
    expect(getPriority(task(14, 'days', at(2026, 11, 7)), NOW)).toBe(2)
  })

  it('is 1.0 when due and for never-done tasks', () => {
    expect(getPriority(task(7, 'days', at(2026, 11, 28)), NOW)).toBe(1)
    expect(getPriority(task(7, 'days', null), NOW)).toBe(1)
  })
})

describe('sortByPriority', () => {
  it('puts the most overdue first, then the easier of two equally urgent chores', () => {
    const sorted = sortByPriority(
      [
        { ...task(1, 'days', at(2026, 12, 5, 7)), title: 'Dishwasher', effort: 2 }, // done today: 0
        { ...task(14, 'days', at(2026, 11, 7)), title: 'Bedsheets', effort: 2 }, // 2.0
        { ...task(7, 'days', at(2026, 11, 28)), title: 'Stove top', effort: 6 }, // 1.0
        { ...task(7, 'days', at(2026, 11, 28)), title: 'Vacuum', effort: 4 }, // 1.0, easier than stove
      ],
      NOW,
    )
    expect(sorted.map((t) => t.title)).toEqual(['Bedsheets', 'Vacuum', 'Stove top', 'Dishwasher'])
  })
})

describe('describe…', () => {
  it('words intervals', () => {
    expect(describeInterval(1, 'days')).toBe('Every day')
    expect(describeInterval(2, 'weeks')).toBe('Every 2 weeks')
    expect(describeInterval(1, 'months')).toBe('Every month')
  })

  it('words statuses', () => {
    expect(describeStatus({ kind: 'overdue', by: 1, unit: 'days' })).toBe('Overdue since yesterday')
    expect(describeStatus({ kind: 'overdue', by: 3, unit: 'days' })).toBe('Overdue by 3 days')
    expect(describeStatus({ kind: 'upcoming', in: 1, unit: 'days' })).toBe('Next tomorrow')
    expect(describeStatus({ kind: 'upcoming', in: 4, unit: 'days' })).toBe('Next in 4 days')
    expect(describeStatus({ kind: 'never' })).toBe('Not done yet')
  })
})

describe('ranges ("every 3–4 weeks")', () => {
  const NOW = new Date(2026, 11, 12, 10, 0)
  const doneDaysAgo = (days: number) => ({
    interval_value: 3,
    interval_max: 4,
    interval_unit: 'weeks' as const,
    last_done_at: new Date(2026, 11, 12 - days, 9, 0).toISOString(),
  })

  it('is fine before 3 weeks, due during the 4th week, overdue after', () => {
    expect(getStatus(doneDaysAgo(10), NOW)).toEqual({ kind: 'upcoming', in: 11, unit: 'days' })
    expect(getStatus(doneDaysAgo(21), NOW)).toEqual({ kind: 'due', left: 7 })
    expect(getStatus(doneDaysAgo(27), NOW)).toEqual({ kind: 'due', left: 1 })
    expect(getStatus(doneDaysAgo(28), NOW)).toEqual({ kind: 'due', left: 0 })
    expect(getStatus(doneDaysAgo(30), NOW)).toEqual({ kind: 'overdue', by: 2, unit: 'days' })
  })

  it('reads naturally', () => {
    expect(describeInterval(3, 'weeks', 4)).toBe('Every 3–4 weeks')
    expect(describeInterval(2, 'weeks', null)).toBe('Every 2 weeks')
    expect(describeStatus({ kind: 'due', left: 5 })).toBe('Due · 5 days left')
    expect(describeStatus({ kind: 'due', left: 0 })).toBe('Due today')
  })
})
