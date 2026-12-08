import { addDays, differenceInCalendarDays, format, getDay, isToday, isYesterday, parseISO } from 'date-fns'
import { ymd } from '../../core/notes/dates'

/** "Today", "Tomorrow", "Fri", "Fri Dec 18", "Jan 1, 2027". */
export function describeDay(date: string, now = new Date()): string {
  const d = parseISO(date)
  const diff = differenceInCalendarDays(d, now)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  if (diff > 1 && diff < 7) return format(d, 'EEEE')
  if (d.getFullYear() === now.getFullYear()) return format(d, 'EEE MMM d')
  return format(d, 'MMM d, yyyy')
}

/** Group headings for the list: "Today", "Yesterday", "Mon, Dec 7". */
export function dayHeading(createdAt: string): string {
  const d = new Date(createdAt)
  if (isToday(d)) return 'Today'
  if (isYesterday(d)) return 'Yesterday'
  return format(d, 'EEE, MMM d')
}

/** Snooze choices, as dates. */
export function snoozeOptions(now = new Date()): { label: string; date: string }[] {
  const dow = getDay(now)
  const saturday = addDays(now, dow === 6 ? 7 : 6 - dow)
  const monday = addDays(now, ((8 - dow) % 7) || 7)
  return [
    { label: 'Tomorrow', date: ymd(addDays(now, 1)) },
    { label: 'This weekend', date: ymd(saturday) },
    { label: 'Next week', date: ymd(monday) },
  ]
}

/** Quick "when" choices on a new note. */
export function whenOptions(now = new Date()): { label: string; date: string | null }[] {
  return [{ label: 'No banner', date: null }, { label: 'Today', date: ymd(now) }, ...snoozeOptions(now)]
}
