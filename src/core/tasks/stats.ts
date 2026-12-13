import { addWeeks, format, isSameDay, startOfMonth, startOfWeek, subDays } from 'date-fns'
import type { Schedulable } from './schedule'
import { getPriority } from './schedule'

/**
 * Who did how many chores, the chore log, and the task board filters.
 * Pure functions only (no data access), so they're easy to test.
 */

export type LoggedChore = { id: string; task_id: string; member_id: string; done_at: string }
export type ChoreInfo = { id: string; title: string; effort: number }

/** Weeks start on Monday. */
export const WEEK_STARTS_ON = 1 as const

export type Period = 'week' | 'month'

/** When "this week" or "this month" started. */
export function periodStart(period: Period, now: Date): Date {
  return period === 'week' ? startOfWeek(now, { weekStartsOn: WEEK_STARTS_ON }) : startOfMonth(now)
}

export type Tally = { memberId: string; chores: number; effort: number }

/**
 * Chores and effort points per person since `from`, in the order of
 * `memberIds` (everyone is listed, even with 0). Effort is the chore's
 * 1–10 effort; a chore that's since been deleted counts as 3.
 */
export function tally(logs: LoggedChore[], chores: Map<string, ChoreInfo>, memberIds: string[], from: Date, to = new Date(8.64e15)): Tally[] {
  const out = new Map(memberIds.map((id) => [id, { memberId: id, chores: 0, effort: 0 }]))
  for (const log of logs) {
    const at = new Date(log.done_at)
    if (at < from || at >= to) continue
    const t = out.get(log.member_id)
    if (!t) continue
    t.chores += 1
    t.effort += chores.get(log.task_id)?.effort ?? 3
  }
  return [...out.values()]
}

/** Each person's share of the chores, as whole percentages that add up to 100 (all 0 when nothing's done). */
export function shares(tallies: Tally[]): number[] {
  const total = tallies.reduce((n, t) => n + t.chores, 0)
  if (!total) return tallies.map(() => 0)
  const raw = tallies.map((t) => (t.chores / total) * 100)
  const floors = raw.map(Math.floor)
  let left = 100 - floors.reduce((a, b) => a + b, 0)
  // Hand out the remainder to the largest fractions.
  const order = raw.map((r, i) => [r - floors[i], i] as const).sort((a, b) => b[0] - a[0])
  for (const [, i] of order) {
    if (left <= 0) break
    floors[i] += 1
    left -= 1
  }
  return floors
}

export type WeekBar = { start: Date; label: string; tallies: Tally[] }

/** The last `weeks` weeks, newest first: "This wk", "Last wk", then "Nov 23"… */
export function weeklyBars(logs: LoggedChore[], chores: Map<string, ChoreInfo>, memberIds: string[], now: Date, weeks = 4): WeekBar[] {
  const thisWeek = startOfWeek(now, { weekStartsOn: WEEK_STARTS_ON })
  return Array.from({ length: weeks }, (_, i) => {
    const start = addWeeks(thisWeek, -i)
    const label = i === 0 ? 'This wk' : i === 1 ? 'Last wk' : format(start, 'MMM d')
    return { start, label, tallies: tally(logs, chores, memberIds, start, addWeeks(start, 1)) }
  })
}

export type LogDay<T> = { key: string; label: string; entries: T[] }

/** Entries grouped by day, newest first: "Today", "Yesterday · Sat Dec 12", "Fri Dec 11". */
export function groupByDay<T extends { done_at: string }>(entries: T[], now: Date): LogDay<T>[] {
  const sorted = [...entries].sort((a, b) => b.done_at.localeCompare(a.done_at))
  const days: LogDay<T>[] = []
  for (const e of sorted) {
    const at = new Date(e.done_at)
    const key = format(at, 'yyyy-MM-dd')
    let day = days[days.length - 1]
    if (!day || day.key !== key) {
      const label = isSameDay(at, now) ? 'Today' : isSameDay(at, subDays(now, 1)) ? `Yesterday · ${format(at, 'EEE MMM d')}` : format(at, 'EEE MMM d')
      day = { key, label, entries: [] }
      days.push(day)
    }
    day.entries.push(e)
  }
  return days
}

// ---------------------------------------------------------------------------
// Task board
// ---------------------------------------------------------------------------
export const QUICK_MINUTES = 15
export const EASY_EFFORT = 3

export type BoardFilters = { quick: boolean; easy: boolean }
type BoardTask = Schedulable & { title: string; effort: number; est_minutes: number | null }

/**
 * The task board: every chore, most urgent first (see getPriority).
 * "I have 15 minutes" keeps chores that take 15 minutes or less (chores
 * with no time set are left out: we can't tell). "Easy only" keeps effort 3
 * or less. Returns what's shown and what the filters hid.
 */
export function taskBoard<T extends BoardTask>(tasks: T[], filters: BoardFilters, now: Date): { shown: T[]; hidden: T[] } {
  const ranked = [...tasks]
    .map((task) => ({ task, priority: getPriority(task, now) }))
    .sort((a, b) => b.priority - a.priority || a.task.effort - b.task.effort || a.task.title.localeCompare(b.task.title))
    .map((x) => x.task)
  const fits = (t: T) =>
    (!filters.quick || (t.est_minutes !== null && t.est_minutes <= QUICK_MINUTES)) && (!filters.easy || t.effort <= EASY_EFFORT)
  return { shown: ranked.filter(fits), hidden: ranked.filter((t) => !fits(t)) }
}
