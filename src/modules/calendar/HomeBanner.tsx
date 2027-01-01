import { Link } from 'react-router-dom'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { addDays, OFFICE_ICON, officeMode, remindersFor, yearsLabel } from '../../core/calendar/calendar'
import { useCalendarEvents, useOffice } from '../../core/calendar/hooks'
import { timeOf, todayIso } from './data'

/** On Home: who's in the office today, and events reminding you today (or tomorrow's, the day before). */
export default function CalendarBanner() {
  const { household, member } = useHousehold()
  const today = todayIso()
  const events = useCalendarEvents(household.id).data ?? []
  const office = useOffice(household.id, today, today).data
  const members = useHouseholdMembers(household.id).data ?? []
  const away = members
    .filter((m) => m.role === 'adult' && m.id !== member.id)
    .map((m) => ({ m, mode: officeMode(m.id, today, office?.days ?? [], office?.usual ?? []) }))
    .filter((x) => x.mode !== 'home')
  const reminders = remindersFor(events, today)
  if (!away.length && !reminders.length) return null
  return (
    <ul className="space-y-2" aria-label="Calendar today">
      {away.map(({ m, mode }) => (
        <li key={m.id}>
          <Link to="/calendar/office" className="flex items-center gap-2 rounded-3xl bg-sky-50 px-4 py-3 text-sky-900 shadow-soft ring-1 ring-sky-200">
            <span className="text-lg">{m.avatar ?? '🏢'}</span>
            <b className="flex-1">
              {m.display_name}’s in the office today · {OFFICE_ICON[mode]} {mode === 'train' ? 'train' : 'driving'}
            </b>
          </Link>
        </li>
      ))}
      {reminders.map(({ ev, date }) => (
        <li key={`${ev.id}${date}`}>
          <Link to="/calendar" className="flex items-center gap-2 rounded-3xl bg-white px-4 py-3 shadow-soft ring-1 ring-stone-900/5">
            <span className="text-lg">{ev.emoji ?? '📅'}</span>
            <span className="min-w-0 flex-1">
              <b>{ev.title}</b> {date === today ? (ev.start_time ? `at ${timeOf(ev.start_time.slice(0, 5))}` : 'today') : 'tomorrow'}
              {yearsLabel(ev, date) && <span className="text-stone-500"> · {yearsLabel(ev, date)}</span>}
            </span>
            {date === addDays(today, 1) && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">tomorrow</span>}
          </Link>
        </li>
      ))}
    </ul>
  )
}
