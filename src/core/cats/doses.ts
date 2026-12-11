import { format, isSameDay, startOfDay, subDays } from 'date-fns'
import type { TimeOfDay } from '../../lib/database.types'

/**
 * Medicine doses: one daily task per dose time (morning, evening). A dose is
 * "given" once it's logged that day. Before its time it's "later"; in its
 * window it's "due"; after the window it's "late".
 */
export type DoseState = 'given' | 'later' | 'due' | 'late'

/** Hours (24h clock) when each dose is expected, and when it counts as late. */
export const DOSE_WINDOWS: Record<TimeOfDay, { from: number; lateAfter: number; label: string; icon: string }> = {
  morning: { from: 6, lateAfter: 11, label: 'Morning', icon: '☀️' },
  evening: { from: 17, lateAfter: 22, label: 'Evening', icon: '🌙' },
  any: { from: 0, lateAfter: 20, label: 'Daily', icon: '💊' },
}

export function doseState(timeOfDay: TimeOfDay, lastGivenAt: string | null, now: Date): DoseState {
  if (lastGivenAt && isSameDay(new Date(lastGivenAt), now)) return 'given'
  const hour = now.getHours() + now.getMinutes() / 60
  const w = DOSE_WINDOWS[timeOfDay]
  if (hour < w.from) return 'later'
  return hour >= w.lateAfter ? 'late' : 'due'
}

export type DoseLog = { id?: string; task_id: string; done_at: string; member_id: string }

/**
 * The last `days` days (oldest first), with each dose time given or missed,
 * for the little history grid. Today's not-yet-due doses are "later".
 */
export function doseHistory(
  doses: { id: string; time_of_day: TimeOfDay }[],
  logs: DoseLog[],
  now: Date,
  days = 7,
): { day: Date; label: string; slots: { taskId: string; state: 'given' | 'missed' | 'later'; by?: string; at?: string }[] }[] {
  const out = []
  for (let i = days - 1; i >= 0; i--) {
    const day = startOfDay(subDays(now, i))
    const slots = doses.map((d) => {
      const log = logs.find((l) => l.task_id === d.id && isSameDay(new Date(l.done_at), day))
      if (log) return { taskId: d.id, state: 'given' as const, by: log.member_id, at: log.done_at }
      const pending = i === 0 && doseState(d.time_of_day, null, now) !== 'late'
      return { taskId: d.id, state: pending ? ('later' as const) : ('missed' as const) }
    })
    out.push({ day, label: i === 0 ? 'Today' : format(day, 'EEEEE'), slots })
  }
  return out
}
