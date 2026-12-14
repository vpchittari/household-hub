import { describe, expect, it } from 'vitest'
import { PHASES, tipFor } from './phases'
import { cycleGaps, cycleStats, cycleToday, type PeriodInput } from './predict'

// A year of real history (2026): two start dates are estimates.
const p = (start_on: string, end_on: string | null = null, estimated = false): PeriodInput => ({ start_on, end_on, estimated })
const YEAR = [
  p('2026-01-13', '2026-01-17'),
  p('2026-02-12', '2026-02-16'),
  p('2026-03-10', '2026-03-14'),
  p('2026-04-08', '2026-04-12'),
  p('2026-05-04', '2026-05-08'),
  p('2026-05-27', null, true),
  p('2026-06-28', '2026-07-02'),
  p('2026-07-23', null, true),
  p('2026-08-17', '2026-08-21'),
  p('2026-09-13', '2026-09-17'),
  p('2026-10-10', '2026-10-14'),
  p('2026-11-05', '2026-11-09'),
  p('2026-11-30', '2026-12-03'),
]
const OVULATIONS = ['2026-03-23', '2026-11-17']

describe('cycleGaps', () => {
  it('leaves out cycles that touch an estimated start', () => {
    const gaps = cycleGaps(YEAR)
    expect(gaps.map((g) => g.days)).toEqual([30, 26, 29, 26, 23, 32, 25, 25, 27, 27, 26, 25])
    expect(gaps.filter((g) => !g.counted).map((g) => g.start_on)).toEqual(['2026-05-04', '2026-05-27', '2026-06-28', '2026-07-23'])
  })
  it('leaves out a gap that must hide a missed period', () => {
    expect(cycleGaps([p('2026-01-01'), p('2026-03-01')])[0].counted).toBe(false)
  })
})

describe('cycleStats', () => {
  it('averages recent cycles, newest weighing most', () => {
    // Last 6 counted: 29, 26, 27, 27, 26, 25 → weighted 26.2
    expect(cycleStats(YEAR, OVULATIONS)).toEqual({ cycle: 26, range: [25, 29], period: 5, luteal: 15, basedOn: 8 })
  })
  it('falls back to typical numbers with no history', () => {
    expect(cycleStats([p('2026-12-01')], [])).toMatchObject({ cycle: 28, period: 5, luteal: 14, basedOn: 0 })
  })
  it('follows a change: shorter recent cycles pull the average down', () => {
    const shorter = [...YEAR, p('2026-12-24', '2026-12-28'), p('2027-01-17', '2027-01-21'), p('2027-02-10')]
    expect(cycleStats(shorter, []).cycle).toBe(24)
  })
})

describe('cycleToday', () => {
  const at = (today: string) => cycleToday(YEAR, OVULATIONS, today)!

  it('today (Dec 14): day 15, next period Dec 26, luteal, low chance', () => {
    expect(at('2026-12-14')).toMatchObject({ dayOf: 15, next: '2026-12-26', daysUntil: 12, phase: 'luteal', chance: 'low', ovulation: '2026-12-11', periodDay: null, lateBy: 0 })
  })
  it('during the period: the menstrual phase, day by day', () => {
    expect(at('2026-12-02')).toMatchObject({ phase: 'menstrual', periodDay: 3, chance: 'low' })
    expect(at('2026-12-04').phase).not.toBe('menstrual') // it ended Dec 3
  })
  it('a period with no end date lasts the usual length', () => {
    const open = [...YEAR.slice(0, -1), p('2026-11-30')]
    expect(cycleToday(open, OVULATIONS, '2026-12-04')!.periodDay).toBe(5)
    expect(cycleToday(open, OVULATIONS, '2026-12-05')!.periodDay).toBeNull()
  })
  it('rising chance before ovulation, then the ovulation phase', () => {
    expect(at('2026-12-06')).toMatchObject({ phase: 'follicular', chance: 'medium' })
    expect(at('2026-12-09')).toMatchObject({ phase: 'follicular', chance: 'high' })
    expect(at('2026-12-11')).toMatchObject({ phase: 'ovulation', chance: 'high' })
    expect(at('2026-12-13')).toMatchObject({ phase: 'luteal', chance: 'low' })
  })
  it('an ovulation logged this cycle is used instead of the estimate', () => {
    const t = cycleToday(YEAR, [...OVULATIONS, '2026-12-13'], '2026-12-14')!
    expect(t).toMatchObject({ ovulation: '2026-12-13', ovulationLogged: true, phase: 'ovulation' })
  })
  it('late: counts the days past the expected start', () => {
    expect(at('2026-12-28')).toMatchObject({ lateBy: 2, daysUntil: -2, dayOf: 29, chance: 'low' })
  })
  it('nothing logged yet: no prediction', () => {
    expect(cycleToday([], [], '2026-12-14')).toBeNull()
  })
})

describe('phases', () => {
  it('every phase has a look, tips and nutrients for the food tags', () => {
    for (const ph of Object.values(PHASES)) {
      expect(ph.tips.length).toBeGreaterThan(1)
      expect(ph.nutrients.length).toBeGreaterThan(0)
    }
    expect(PHASES.menstrual.nutrients).toContain('iron')
  })
  it('rotates tips by day, the same all day', () => {
    expect(tipFor('luteal', '2026-12-14')).toBe(tipFor('luteal', '2026-12-14'))
    const week = ['10', '11', '12', '13'].map((d) => tipFor('menstrual', `2026-12-${d}`))
    expect(new Set(week).size).toBeGreaterThan(1)
  })
})
