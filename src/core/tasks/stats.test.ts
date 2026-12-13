import { describe, expect, it } from 'vitest'
import { groupByDay, periodStart, shares, tally, taskBoard, weeklyBars, type ChoreInfo, type LoggedChore } from './stats'

// Sunday Dec 13 2026, 6 pm. The week started Monday Dec 7.
const now = new Date(2026, 11, 13, 18, 0)
const at = (month: number, day: number, hour = 9) => new Date(2026, month, day, hour).toISOString()
const chores = new Map<string, ChoreInfo>([
  ['trash', { id: 'trash', title: 'Take out trash', effort: 2 }],
  ['sheets', { id: 'sheets', title: 'Wash bedsheets', effort: 6 }],
])
let n = 0
const log = (task: string, member: string, done_at: string): LoggedChore => ({ id: String(++n), task_id: task, member_id: member, done_at })

describe('periodStart', () => {
  it('starts weeks on Monday and months on the 1st', () => {
    expect(periodStart('week', now)).toEqual(new Date(2026, 11, 7))
    expect(periodStart('month', now)).toEqual(new Date(2026, 11, 1))
  })
})

describe('tally', () => {
  const logs = [
    log('trash', 'alex', at(11, 13)),
    log('sheets', 'alex', at(11, 8)),
    log('trash', 'sam', at(11, 9)),
    log('trash', 'sam', at(11, 6)), // last week
    log('gone', 'sam', at(11, 10)), // a deleted chore counts as effort 3
  ]
  it('counts chores and effort per person this week, everyone listed', () => {
    expect(tally(logs, chores, ['alex', 'sam', 'pat'], periodStart('week', now))).toEqual([
      { memberId: 'alex', chores: 2, effort: 8 },
      { memberId: 'sam', chores: 2, effort: 5 },
      { memberId: 'pat', chores: 0, effort: 0 },
    ])
  })
  it('counts the whole month', () => {
    expect(tally(logs, chores, ['sam'], periodStart('month', now))[0].chores).toBe(3)
  })
})

describe('shares', () => {
  it('adds up to 100', () => {
    const t = (c: number) => ({ memberId: 'x', chores: c, effort: 0 })
    expect(shares([t(7), t(5)])).toEqual([58, 42])
    expect(shares([t(1), t(1), t(1)]).reduce((a, b) => a + b)).toBe(100)
    expect(shares([t(0), t(0)])).toEqual([0, 0])
  })
})

describe('weeklyBars', () => {
  it('labels this week, last week, then the Monday', () => {
    const bars = weeklyBars([log('trash', 'alex', at(11, 1)), log('trash', 'alex', at(11, 12))], chores, ['alex'], now)
    expect(bars.map((b) => b.label)).toEqual(['This wk', 'Last wk', 'Nov 23', 'Nov 16'])
    expect(bars.map((b) => b.tallies[0].chores)).toEqual([1, 1, 0, 0])
  })
})

describe('groupByDay', () => {
  it('groups newest first with friendly day names', () => {
    const days = groupByDay([log('trash', 'a', at(11, 11, 19)), log('trash', 'a', at(11, 13, 8)), log('trash', 'a', at(11, 12, 9)), log('trash', 'a', at(11, 13, 7))], now)
    expect(days.map((d) => d.label)).toEqual(['Today', 'Yesterday · Sat Dec 12', 'Fri Dec 11'])
    expect(days[0].entries.map((e) => new Date(e.done_at).getHours())).toEqual([8, 7])
  })
})

describe('taskBoard', () => {
  const task = (title: string, effort: number, est_minutes: number | null, daysAgo: number) => ({
    title,
    effort,
    est_minutes,
    interval_value: 1,
    interval_unit: 'weeks' as const,
    interval_max: null,
    last_done_at: new Date(2026, 11, 13 - daysAgo, 9).toISOString(),
  })
  const tasks = [task('Wash bedsheets', 6, 40, 20), task('Take out trash', 2, 5, 7), task('Water plants', 2, null, 10), task('Vacuum', 4, 15, 3)]

  it('lists everything most urgent first with no filters', () => {
    expect(taskBoard(tasks, { quick: false, easy: false }, now).shown.map((t) => t.title)).toEqual(['Wash bedsheets', 'Water plants', 'Take out trash', 'Vacuum'])
  })
  it('"I have 15 minutes" keeps chores of 15 minutes or less, leaving out ones with no time set', () => {
    const b = taskBoard(tasks, { quick: true, easy: false }, now)
    expect(b.shown.map((t) => t.title)).toEqual(['Take out trash', 'Vacuum'])
    expect(b.hidden.map((t) => t.title)).toEqual(['Wash bedsheets', 'Water plants'])
  })
  it('"Easy only" keeps effort 3 or less; both filters together', () => {
    expect(taskBoard(tasks, { quick: false, easy: true }, now).shown.map((t) => t.title)).toEqual(['Water plants', 'Take out trash'])
    expect(taskBoard(tasks, { quick: true, easy: true }, now).shown.map((t) => t.title)).toEqual(['Take out trash'])
  })
})
