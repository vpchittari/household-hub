import { addDays, addMonths, addWeeks, format, getDay, isValid, parse, startOfMonth } from 'date-fns'

/**
 * Finds a date in everyday words, relative to today (the phone's local date):
 * "today", "tonight", "tomorrow", "Friday", "next Friday", "this weekend",
 * "next week", "next month", "in 3 days", "in 2 weeks", "Dec 20",
 * "December 20th", "20 Dec", "12/20", "Christmas", "New Year", "Valentine's".
 *
 * `vague` is true for spans like "next month", where the reminder should
 * start at the beginning rather than a few days before.
 */
export type FoundDate = { date: Date; vague: boolean }

export const ymd = (d: Date) => format(d, 'yyyy-MM-dd')

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function nextYearly(today: Date, month: number, day: number): Date {
  const d = new Date(today.getFullYear(), month, day)
  return d < startOfDay(today) ? new Date(today.getFullYear() + 1, month, day) : d
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

export function findDate(text: string, now: Date): FoundDate | null {
  const t = text.toLowerCase()
  const today = startOfDay(now)

  if (/\b(today|tonight|this (morning|afternoon|evening))\b/.test(t)) return { date: today, vague: false }
  if (/\bday after tomorrow\b/.test(t)) return { date: addDays(today, 2), vague: false }
  if (/\btomorrow\b|\btmrw?\b/.test(t)) return { date: addDays(today, 1), vague: false }

  const inN = t.match(/\bin (\d{1,2}|a|an|one|two|three|four) (day|week|month)s?\b/)
  if (inN) {
    const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 }[inN[1]] ?? Number(inN[1])
    const unit = inN[2]
    const date = unit === 'day' ? addDays(today, n) : unit === 'week' ? addWeeks(today, n) : addMonths(today, n)
    return { date, vague: unit === 'month' }
  }

  const weekend = t.match(/\b(this|next)? ?weekend\b/)
  if (weekend) {
    const dow = getDay(today)
    let date = dow === 6 || dow === 0 ? today : addDays(today, 6 - dow) // the coming Saturday (or today, if it's the weekend)
    if (weekend[1] === 'next') date = addDays(date, dow === 0 ? 6 : 7)
    return { date, vague: false }
  }
  if (/\bnext week\b/.test(t)) return { date: addDays(today, ((8 - getDay(today)) % 7) || 7), vague: true }
  if (/\bnext month\b/.test(t)) return { date: startOfMonth(addMonths(today, 1)), vague: true }

  // Full day names only: "sat" or "sun" alone are too often ordinary words.
  const weekday = t.match(/\b(this |next |on )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)
  if (weekday) {
    const target = WEEKDAYS.indexOf(weekday[2])
    let ahead = (target - getDay(today) + 7) % 7
    if (weekday[1]?.trim() === 'next' && ahead === 0) ahead = 7
    return { date: addDays(today, ahead), vague: false }
  }

  // "Dec 20", "December 20th", "20 Dec"
  const monthDay =
    t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.? (\d{1,2})(st|nd|rd|th)?\b/) ??
    t.match(/\b(\d{1,2})(st|nd|rd|th)? (?:of )?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/)
  if (monthDay) {
    const [monthWord, day] = /^\d/.test(monthDay[1]) ? [monthDay[3], Number(monthDay[1])] : [monthDay[1], Number(monthDay[2])]
    const month = MONTHS.indexOf(monthWord.slice(0, 3))
    if (month >= 0 && day >= 1 && day <= 31) return { date: nextYearly(today, month, day), vague: false }
  }

  // US style "12/20" or "12/20/2026"
  const slash = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)
  if (slash) {
    const [m, d, y] = [Number(slash[1]), Number(slash[2]), slash[3]]
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      if (y) {
        const parsed = parse(`${m}/${d}/${y.length === 2 ? '20' + y : y}`, 'M/d/yyyy', today)
        if (isValid(parsed)) return { date: parsed, vague: false }
      } else return { date: nextYearly(today, m - 1, d), vague: false }
    }
  }

  if (/\b(christmas|xmas)\b/.test(t)) return { date: nextYearly(today, 11, 25), vague: false }
  if (/\bnew year'?s?\b/.test(t)) return { date: nextYearly(today, 0, 1), vague: false }
  if (/\bvalentine/.test(t)) return { date: nextYearly(today, 1, 14), vague: false }
  if (/\bhalloween\b/.test(t)) return { date: nextYearly(today, 9, 31), vague: false }

  return null
}
