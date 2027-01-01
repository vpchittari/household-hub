import type { CalendarEvent, CardStatement, FinanceBill, FinanceCard, FinancePaid, MealSlot, Note, OfficeDay, OfficeMode, OfficeUsual, TaskWithStatus } from '../../lib/database.types'
import { dayOf, statementFor } from '../finance/finance'
import { nextDue, type IntervalUnit } from '../tasks/schedule'

/**
 * Everything on the calendar, worked out from what each tab already stores
 * plus calendar events and office days. No React, no network (tested in
 * calendar.test.ts). Days are 'YYYY-MM-DD' in the household's own time.
 */

export type ItemKind = 'event' | 'chore' | 'cat' | 'meal' | 'money' | 'note'
export const KINDS: { key: ItemKind; label: string; icon: string; color: string }[] = [
  // The fixed order of a colour-blind-safe palette; each kind also has an icon and a name.
  { key: 'event', label: 'Events', icon: '📅', color: '#257de0' },
  { key: 'chore', label: 'Chores', icon: '🧹', color: '#00b894' },
  { key: 'cat', label: 'Cats', icon: '🐱', color: '#f47230' },
  { key: 'meal', label: 'Meals', icon: '🍽️', color: '#f2a600' },
  { key: 'money', label: 'Money', icon: '💳', color: '#6a4ce2' },
  { key: 'note', label: 'Notes', icon: '📝', color: '#ec4647' },
]
export const kindColor = (k: ItemKind) => KINDS.find((x) => x.key === k)!.color

export type CalendarItem = {
  /** Unique within a day. */
  id: string
  date: string
  kind: ItemKind
  title: string
  emoji?: string | null
  /** 'HH:MM', or none for all day. */
  time?: string | null
  minutes?: number | null
  /** Member ids it's for (empty = everyone). */
  who?: string[]
  sub?: string
  /** A chore or cat care task that can be ticked off from the calendar. */
  taskId?: string
  done?: boolean
  /** Days late (chores). */
  late?: number
  /** A calendar event (to open and change it). */
  event?: CalendarEvent
  /** A short warning: "last day". */
  tag?: string
}

// ---------------------------------------------------------------------------
// Days
// ---------------------------------------------------------------------------
const DAY = 86400000
const t = (d: string) => Date.parse(`${d}T00:00:00Z`)
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export const addDays = (d: string, n: number) => iso(t(d) + n * DAY)
export const daysBetween = (a: string, b: string) => Math.round((t(b) - t(a)) / DAY)
/** 1 = Monday … 7 = Sunday. */
export const weekday = (d: string) => ((new Date(t(d)).getUTCDay() + 6) % 7) + 1
/** The Sunday a week starts on. */
export const weekStart = (d: string) => addDays(d, -(weekday(d) % 7))
export const localDay = (date: Date) => date.toLocaleDateString('en-CA')
export const monthOfDay = (d: string) => d.slice(0, 7)
/** Every day from `from` to `to`, both included. */
export function daysFrom(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

// ---------------------------------------------------------------------------
// Repeating events
// ---------------------------------------------------------------------------

/** The days an event happens on between `from` and `to`. */
export function occurrences(ev: Pick<CalendarEvent, 'starts_on' | 'repeat' | 'repeat_until'>, from: string, to: string): string[] {
  const last = ev.repeat_until && ev.repeat_until < to ? ev.repeat_until : to
  const start = ev.starts_on
  if (ev.repeat === 'none') return start >= from && start <= last ? [start] : []
  const out: string[] = []
  if (ev.repeat === 'weekly') {
    const skip = Math.max(0, Math.ceil(daysBetween(start, from) / 7))
    for (let d = addDays(start, skip * 7); d <= last; d = addDays(d, 7)) if (d >= from) out.push(d)
    return out
  }
  const [sy, sm, sd] = start.split('-').map(Number)
  const [fy, fm] = from.split('-').map(Number)
  const [ly, lm] = last.split('-').map(Number)
  for (let y = fy, m = fm; y < ly || (y === ly && m <= lm); m === 12 ? ((y += 1), (m = 1)) : (m += 1)) {
    if (ev.repeat === 'yearly' && m !== sm) continue
    const d = dayOf(`${y}-${String(m).padStart(2, '0')}`, sd)
    if (d >= start && d >= from && d <= last && (y > sy || (y === sy && m >= sm))) out.push(d)
  }
  return out
}

/** "turns 60", "5 years", or '' (birthdays and anniversaries with a year). */
export function yearsLabel(ev: Pick<CalendarEvent, 'kind' | 'year'>, on: string): string {
  if (!ev.year) return ''
  const n = Number(on.slice(0, 4)) - ev.year
  if (n <= 0) return ''
  if (ev.kind === 'birthday') return `turns ${n}`
  return `${n} year${n === 1 ? '' : 's'}`
}

// ---------------------------------------------------------------------------
// Office days
// ---------------------------------------------------------------------------

/** Where someone is on a day: what they set for it, else their usual week, else home. */
export function officeMode(memberId: string, day: string, days: OfficeDay[], usual: OfficeUsual[]): OfficeMode {
  return days.find((d) => d.member_id === memberId && d.day === day)?.mode ?? usual.find((u) => u.member_id === memberId && u.weekday === weekday(day))?.mode ?? 'home'
}

export const OFFICE_ICON: Record<OfficeMode, string> = { home: '🏠', drive: '🚗', train: '🚆' }

// ---------------------------------------------------------------------------
// Putting it together
// ---------------------------------------------------------------------------

export type Sources = {
  events: CalendarEvent[]
  /** Chores and cat care ('chores', 'cats'); medicine isn't on the calendar. */
  tasks: TaskWithStatus[]
  slots: MealSlot[]
  notes: Note[]
  cards: FinanceCard[]
  bills: FinanceBill[]
  paid: FinancePaid[]
  statements: CardStatement[]
}

const DINNER: Record<string, string> = { delivery: '🛵', out: '🍽️', leftovers: '♻️', own: '👥' }
const money = (v: number | string) => Number(v).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const hhmm = (time: string | null) => (time ? time.slice(0, 5) : null)

/** Every item between `from` and `to`, all-day ones first, then by time. */
export function itemsBetween(src: Sources, from: string, to: string, today: string): CalendarItem[] {
  const out: CalendarItem[] = []

  for (const ev of src.events)
    for (const date of occurrences(ev, from, to))
      out.push({ id: `e-${ev.id}-${date}`, date, kind: 'event', title: ev.title, emoji: ev.emoji, time: hhmm(ev.start_time), minutes: ev.minutes, who: ev.who, sub: [yearsLabel(ev, date), ev.place].filter(Boolean).join(' · ') || undefined, event: ev })

  for (const task of src.tasks) {
    if (task.area !== 'chores' && task.area !== 'cats') continue
    const kind: ItemKind = task.area === 'cats' ? 'cat' : 'chore'
    const base = { kind, title: task.title, emoji: task.icon, taskId: task.id }
    const lastDay = task.last_done_at ? localDay(new Date(task.last_done_at)) : null
    const due = task.last_done_at ? localDay(nextDue(new Date(task.last_done_at), task.interval_value, task.interval_unit as IntervalUnit)) : today
    // Done today: shown ticked on today; its next time shows too.
    if (lastDay === today && today >= from && today <= to) out.push({ ...base, id: `t-${task.id}-done`, date: today, done: true })
    const date = due < today ? today : due
    if (date >= from && date <= to && !(date === today && lastDay === today)) out.push({ ...base, id: `t-${task.id}`, date, late: due < today ? daysBetween(due, today) : undefined })
  }

  for (const s of src.slots) {
    if (s.slot !== 'dinner' || s.day < from || s.day > to || s.kind === 'skipped') continue
    const names = (s.items ?? []).map((i) => i.name).join(' + ')
    const title = s.kind === 'delivery' || s.kind === 'out' ? s.place || (s.kind === 'out' ? 'Eating out' : 'Delivery') : s.kind === 'leftovers' ? 'Leftovers' : s.kind === 'own' ? 'Own meals' : names
    if (!title) continue
    out.push({ id: `m-${s.id}`, date: s.day, kind: 'meal', title, emoji: DINNER[s.kind] ?? s.items?.[0]?.icon ?? '🍽️', sub: 'Dinner' })
  }

  for (const n of src.notes) {
    if (n.done_at) continue
    const title = n.title || n.text.split('\n')[0].slice(0, 80)
    if (n.event_on && n.event_on >= from && n.event_on <= to) {
      const label = n.kind === 'package' ? { emoji: '📦', sub: `arriving${n.place ? ` · ${n.place}` : ''}` } : n.kind === 'return' ? { emoji: '↩️', sub: 'return by', tag: 'last day' } : { emoji: n.icon ?? '📝', sub: undefined }
      out.push({ id: `n-${n.id}`, date: n.event_on, kind: 'note', title, emoji: label.emoji, sub: label.sub, tag: 'tag' in label ? label.tag : undefined })
    }
    if (n.remind_on && n.remind_on !== n.event_on && n.remind_on >= from && n.remind_on <= to) out.push({ id: `r-${n.id}`, date: n.remind_on, kind: 'note', title, emoji: '🔔', sub: 'reminder' })
  }

  // Cards and bills due (pay days aren't on the calendar).
  const months = [...new Set(daysFrom(from, to).map(monthOfDay))]
  for (const m of months) {
    for (const card of src.cards) {
      const date = dayOf(m, card.due_day)
      if (date < from || date > to || src.paid.some((p) => p.kind === 'card' && p.ref_id === card.id && p.month === `${m}-01`)) continue
      const s = statementFor(card, src.statements, date)
      out.push({ id: `c-${card.id}-${m}`, date, kind: 'money', title: `${card.name} due`, emoji: '💳', sub: [s ? money(s.total) : null, card.autopay ? 'autopay' : null].filter(Boolean).join(' · ') || undefined })
    }
    for (const bill of src.bills) {
      const date = dayOf(m, bill.due_day)
      if (date < from || date > to || src.paid.some((p) => p.kind === 'bill' && p.ref_id === bill.id && p.month === `${m}-01`)) continue
      out.push({ id: `b-${bill.id}-${m}`, date, kind: 'money', title: `${bill.name} due`, emoji: bill.emoji ?? '🧾', sub: money(bill.amount) })
    }
  }

  return out.sort((a, b) => a.date.localeCompare(b.date) || Number(!!a.time) - Number(!!b.time) || (a.time ?? '').localeCompare(b.time ?? '') || KINDS.findIndex((k) => k.key === a.kind) - KINDS.findIndex((k) => k.key === b.kind))
}

/** Events with a reminder for today: on the day, or the day before. */
export function remindersFor(events: CalendarEvent[], today: string): { ev: CalendarEvent; date: string }[] {
  const tomorrow = addDays(today, 1)
  return events.flatMap((ev) => {
    if (ev.remind === 'none') return []
    const on = occurrences(ev, today, tomorrow)
    return on.filter((d) => d === today || ev.remind === 'day_before').map((date) => ({ ev, date }))
  })
}
