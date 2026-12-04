import {
  addDays,
  addHours,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  differenceInMinutes,
  isSameDay,
} from 'date-fns'

/**
 * When is a repeating task due, and how urgent is it?
 *
 * Day-based tasks (days, weeks, months, years) work in CALENDAR days on the
 * phone's local clock: a daily chore done at 11 pm yesterday is "due today",
 * not "due at 11 pm". Hour-based tasks (cat feeding, later) use exact hours.
 *
 * Priority (from the plan):
 *   priority = days since last done / interval in days
 *   1.0 = due, above 1.0 = overdue. Bedsheets every 14 days, last washed
 *   28 days ago, score 2.0 and rise to the top even though they're easy.
 */

export type IntervalUnit = 'hours' | 'days' | 'weeks' | 'months' | 'years'

export type Schedulable = {
  interval_value: number
  interval_unit: IntervalUnit
  /** ISO timestamp of the latest completion, or null if never done. */
  last_done_at: string | null
}

export type TaskStatus =
  | { kind: 'never' }
  | { kind: 'overdue'; by: number; unit: 'days' | 'hours' }
  | { kind: 'due' }
  | { kind: 'done-today' }
  | { kind: 'upcoming'; in: number; unit: 'days' | 'hours' }

/** The moment (hour tasks) or calendar day (day tasks) the task comes due again. */
export function nextDue(lastDone: Date, value: number, unit: IntervalUnit): Date {
  switch (unit) {
    case 'hours':
      return addHours(lastDone, value)
    case 'days':
      return addDays(lastDone, value)
    case 'weeks':
      return addWeeks(lastDone, value)
    case 'months':
      return addMonths(lastDone, value)
    case 'years':
      return addYears(lastDone, value)
  }
}

export function getStatus(task: Schedulable, now: Date): TaskStatus {
  if (!task.last_done_at) return { kind: 'never' }
  const last = new Date(task.last_done_at)
  const due = nextDue(last, task.interval_value, task.interval_unit)

  if (task.interval_unit === 'hours') {
    const minutesLeft = differenceInMinutes(due, now)
    return minutesLeft > 0
      ? { kind: 'upcoming', in: Math.ceil(minutesLeft / 60), unit: 'hours' }
      : { kind: 'overdue', by: Math.floor(-minutesLeft / 60), unit: 'hours' }
  }

  const daysUntilDue = differenceInCalendarDays(due, now)
  if (daysUntilDue > 0) {
    return isSameDay(last, now) ? { kind: 'done-today' } : { kind: 'upcoming', in: daysUntilDue, unit: 'days' }
  }
  if (daysUntilDue === 0) return { kind: 'due' }
  return { kind: 'overdue', by: -daysUntilDue, unit: 'days' }
}

/** 1.0 = due now, above 1 = overdue, below 1 = not yet. Never-done tasks count as due. */
export function getPriority(task: Schedulable, now: Date): number {
  if (!task.last_done_at) return 1
  const last = new Date(task.last_done_at)
  const due = nextDue(last, task.interval_value, task.interval_unit)
  if (task.interval_unit === 'hours') {
    return differenceInMinutes(now, last) / differenceInMinutes(due, last)
  }
  // Interval measured in calendar days, so "every month" is 28–31 days as appropriate.
  const intervalDays = Math.max(1, differenceInCalendarDays(due, last))
  return differenceInCalendarDays(now, last) / intervalDays
}

/** Most urgent first; among equally urgent ones, the easier one first; then A–Z. */
export function sortByPriority<T extends Schedulable & { effort: number; title: string }>(tasks: T[], now: Date): T[] {
  return [...tasks]
    .map((task) => ({ task, priority: getPriority(task, now) }))
    .sort(
      (a, b) =>
        b.priority - a.priority || a.task.effort - b.task.effort || a.task.title.localeCompare(b.task.title),
    )
    .map((x) => x.task)
}

/** "Every day", "Every 2 weeks", "Every 4 hours". */
export function describeInterval(value: number, unit: IntervalUnit): string {
  const singular = unit.slice(0, -1)
  return value === 1 ? `Every ${singular}` : `Every ${value} ${unit}`
}

/** Short words for a status: "Overdue by 3 days", "Due today", "Next in 2 days". */
export function describeStatus(status: TaskStatus): string {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  switch (status.kind) {
    case 'never':
      return 'Not done yet'
    case 'overdue':
      if (status.unit === 'hours') return status.by < 1 ? 'Due now' : `Overdue by ${plural(status.by, 'hour')}`
      return status.by === 1 ? 'Overdue since yesterday' : `Overdue by ${plural(status.by, 'day')}`
    case 'due':
      return 'Due today'
    case 'done-today':
      return 'Done today'
    case 'upcoming':
      if (status.unit === 'hours') return `Due in ${plural(status.in, 'hour')}`
      return status.in === 1 ? 'Next tomorrow' : `Next in ${plural(status.in, 'day')}`
  }
}
