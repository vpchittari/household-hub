import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'

/**
 * Cycle predictions from past periods. Pure functions on 'YYYY-MM-DD' dates
 * (no data access), tested in cycle.test.ts.
 *
 * - Cycle length: the gap between one period's start and the next. Gaps that
 *   touch an estimated start, or are outside 15–45 days (a missed log), are
 *   left out. The last 6 counted gaps are averaged, newest weighing most.
 * - Period length: the average of the last 6 periods with an end date.
 * - Ovulation: about 14 days before the next period, or your own gap from a
 *   logged ovulation to the next period, once there is one. An ovulation
 *   logged in this cycle is used as is.
 *
 * These are estimates for planning. They aren't reliable birth control.
 */

export type PeriodInput = { start_on: string; end_on: string | null; estimated: boolean }
export type Phase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal'
export type Chance = 'low' | 'medium' | 'high'

export const DEFAULT_CYCLE = 28
export const DEFAULT_PERIOD = 5
export const DEFAULT_LUTEAL = 14
const RECENT = 6

const day = (s: string) => parseISO(s)
export const iso = (d: Date) => format(d, 'yyyy-MM-dd')
const diff = (a: string, b: string) => differenceInCalendarDays(day(a), day(b))

export type CycleGap = { start_on: string; next_start: string; days: number; counted: boolean }

/** Each finished cycle (start → next start), oldest first, and whether it counts for the average. */
export function cycleGaps(periods: PeriodInput[]): CycleGap[] {
  const sorted = [...periods].sort((a, b) => a.start_on.localeCompare(b.start_on))
  return sorted.slice(1).map((p, i) => {
    const prev = sorted[i]
    const days = diff(p.start_on, prev.start_on)
    return { start_on: prev.start_on, next_start: p.start_on, days, counted: !prev.estimated && !p.estimated && days >= 15 && days <= 45 }
  })
}

/** Newest-heavy average of the last few values (weights 1, 2, 3…). */
function weightedRecent(values: number[]): number | null {
  const recent = values.slice(-RECENT)
  if (!recent.length) return null
  let sum = 0
  let weights = 0
  recent.forEach((v, i) => {
    sum += v * (i + 1)
    weights += i + 1
  })
  return sum / weights
}

export type CycleStats = {
  /** Average cycle length in days (whole days). */
  cycle: number
  /** Shortest and longest of the recent counted cycles. */
  range: [number, number]
  period: number
  /** Days from ovulation to the next period. */
  luteal: number
  /** How many cycles the average is based on (0 = using defaults). */
  basedOn: number
}

export function cycleStats(periods: PeriodInput[], ovulations: string[]): CycleStats {
  const counted = cycleGaps(periods).filter((g) => g.counted).map((g) => g.days)
  const avg = weightedRecent(counted)
  const cycle = avg === null ? DEFAULT_CYCLE : Math.round(avg)
  const recent = counted.slice(-RECENT)
  const range: [number, number] = recent.length ? [Math.min(...recent), Math.max(...recent)] : [cycle, cycle]

  const lengths = [...periods]
    .filter((p) => p.end_on && !p.estimated)
    .sort((a, b) => a.start_on.localeCompare(b.start_on))
    .map((p) => diff(p.end_on!, p.start_on) + 1)
  const periodAvg = lengths.length ? lengths.slice(-RECENT).reduce((a, b) => a + b, 0) / Math.min(RECENT, lengths.length) : DEFAULT_PERIOD

  const starts = periods.map((p) => p.start_on).sort()
  const luteals: number[] = []
  for (const o of [...ovulations].sort()) {
    const next = starts.find((s) => s > o)
    if (!next) continue
    const gap = diff(next, o)
    if (gap >= 9 && gap <= 18) luteals.push(gap)
  }
  const luteal = luteals.length ? Math.round(luteals.slice(-RECENT).reduce((a, b) => a + b, 0) / Math.min(RECENT, luteals.length)) : DEFAULT_LUTEAL

  return { cycle, range, period: Math.round(periodAvg), luteal, basedOn: counted.length }
}

export type CycleToday = {
  /** When this cycle started (the latest period). */
  start: string
  /** Cycle day, 1 = first day of the period. */
  dayOf: number
  /** Expected start of the next period, and a ±1–2 day window around it. */
  next: string
  nextWindow: [string, string]
  /** Days until the next period (negative = late). */
  daysUntil: number
  lateBy: number
  /** Last day of this period: its end date, or start + usual length. */
  periodEnd: string
  /** Day of this period (1…), or null when not on a period. */
  periodDay: number | null
  /** Likely ovulation day (logged this cycle, or estimated). */
  ovulation: string
  ovulationLogged: boolean
  phase: Phase
  chance: Chance
  /** Days around ovulation with a higher chance of pregnancy (ovulation − 5 … + 1). */
  fertile: [string, string]
}

/** Where today falls in the cycle. Null until a period has been logged. */
export function cycleToday(periods: PeriodInput[], ovulations: string[], today: string, stats = cycleStats(periods, ovulations)): CycleToday | null {
  const latest = [...periods].filter((p) => p.start_on <= today).sort((a, b) => b.start_on.localeCompare(a.start_on))[0]
  if (!latest) return null
  const start = latest.start_on
  const dayOf = diff(today, start) + 1
  const next = iso(addDays(day(start), stats.cycle))
  const spread = Math.max(1, Math.min(2, Math.round((stats.range[1] - stats.range[0]) / 4)))
  const nextWindow: [string, string] = [iso(addDays(day(next), -spread)), iso(addDays(day(next), spread))]
  const daysUntil = diff(next, today)
  const periodEnd = latest.end_on ?? iso(addDays(day(start), stats.period - 1))
  const periodDay = today <= periodEnd ? dayOf : null

  const loggedThisCycle = ovulations.filter((o) => o >= start && o <= today).sort().pop()
  const ovulation = loggedThisCycle ?? iso(addDays(day(next), -stats.luteal))
  const fertile: [string, string] = [iso(addDays(day(ovulation), -5)), iso(addDays(day(ovulation), 1))]
  const toOvulation = diff(ovulation, today) // positive: ovulation is ahead

  let phase: Phase
  if (periodDay !== null) phase = 'menstrual'
  else if (Math.abs(toOvulation) <= 1) phase = 'ovulation'
  else if (toOvulation > 1) phase = 'follicular'
  else phase = 'luteal'

  let chance: Chance = 'low'
  if (periodDay === null && daysUntil >= 0) {
    if (toOvulation <= 2 && toOvulation >= -1) chance = 'high'
    else if (toOvulation <= 5 && toOvulation > 2) chance = 'medium'
  }

  return {
    start,
    dayOf,
    next,
    nextWindow,
    daysUntil,
    lateBy: Math.max(0, -daysUntil),
    periodEnd,
    periodDay,
    ovulation,
    ovulationLogged: !!loggedThisCycle,
    phase,
    chance,
    fertile,
  }
}
