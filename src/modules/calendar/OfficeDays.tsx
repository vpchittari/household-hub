import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { addDays, OFFICE_ICON, officeMode, weekday, weekStart } from '../../core/calendar/calendar'
import { useOffice, useSetOfficeDay, useSetOfficeUsual } from '../../core/calendar/hooks'
import type { OfficeMode } from '../../lib/database.types'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { todayIso } from './data'

const MODES: [OfficeMode, string][] = [
  ['home', '🏠 Home'],
  ['drive', '🚗 Drive'],
  ['train', '🚆 Train'],
]
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', o)

function ModePicker({ value, onPick, label, small = false }: { value: OfficeMode; onPick: (m: OfficeMode) => void; label: string; small?: boolean }) {
  return (
    <div role="group" aria-label={label} className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
      {MODES.map(([m, text]) => (
        <button
          key={m}
          type="button"
          aria-pressed={value === m}
          onClick={() => onPick(m)}
          className={`rounded-lg py-1.5 font-bold ${small ? 'text-xs' : 'text-[13px]'} ${value === m ? (m === 'home' ? 'bg-white text-stone-900 shadow-sm' : 'bg-sky-600 text-white shadow-sm') : 'text-stone-500'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** Your office days: home, drive or train, day by day. One tap saves, so a last-minute change shows for everyone right away. */
export function OfficeDays() {
  const { household, member } = useHousehold()
  const members = useHouseholdMembers(household.id).data ?? []
  const today = todayIso()
  const [week, setWeek] = useState(0)
  const monday = addDays(weekStart(today), 1 + week * 7)
  const office = useOffice(household.id, addDays(weekStart(today), -7), addDays(weekStart(today), 21))
  const setDay = useSetOfficeDay(household.id, member.id)
  const setUsual = useSetOfficeUsual(household.id, member.id)
  const days = office.data?.days ?? []
  const usual = office.data?.usual ?? []
  const others = members.filter((m) => m.role === 'adult' && m.id !== member.id)
  const weekDays = WEEKDAYS.map((_, i) => addDays(monday, i))

  return (
    <>
      <div className="pt-2">
        <Link to="/calendar" className="-ml-1 inline-flex items-center text-sm font-semibold text-stone-500">
          <ChevronLeft aria-hidden className="size-4" /> Calendar
        </Link>
        <h1 className="mt-1 text-2xl font-bold">🏢 Office days</h1>
      </div>
      <div className="grid grid-cols-3 rounded-2xl bg-stone-100 p-1" role="group" aria-label="Week">
        {[-1, 0, 1].map((w) => (
          <button key={w} type="button" aria-pressed={week === w} onClick={() => setWeek(w)} className={`rounded-xl py-2 text-sm font-bold ${week === w ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}>
            {w === -1 ? 'Last week' : w === 0 ? 'This week' : 'Next week'}
          </button>
        ))}
      </div>
      <Card className="py-1">
        <ul className="divide-y divide-stone-100" aria-label="Your week">
          {weekDays.map((d) => {
            const set = days.find((x) => x.member_id === member.id && x.day === d)
            return (
              <li key={d} className="flex items-center gap-3 py-2.5">
                <div className="w-16 shrink-0">
                  <p className={`font-bold ${d === today ? 'text-brand-700' : ''}`}>{fmt(d, { weekday: 'short' })}</p>
                  <p className="text-xs text-stone-500">{d === today ? 'today' : fmt(d, { month: 'short', day: 'numeric' })}</p>
                </div>
                <ModePicker label={fmt(d, { weekday: 'long' })} value={officeMode(member.id, d, days, usual)} onPick={(mode) => setDay.mutate({ day: d, mode })} />
                {set && <span className="sr-only">changed</span>}
              </li>
            )
          })}
        </ul>
      </Card>
      <ErrorText error={setDay.error ?? setUsual.error} />

      <Card title="Usual week">
        <p className="-mt-2 mb-2 text-sm text-stone-500">Used for any day you haven’t set above.</p>
        <ul className="space-y-1.5" aria-label="Usual week">
          {WEEKDAYS.map((w, i) => (
            <li key={w} className="flex items-center gap-3">
              <span className="w-10 text-sm font-bold">{w}</span>
              <ModePicker small label={`Usually on ${w}`} value={usual.find((u) => u.member_id === member.id && u.weekday === i + 1)?.mode ?? 'home'} onPick={(mode) => setUsual.mutate({ weekday: i + 1, mode })} />
            </li>
          ))}
        </ul>
      </Card>

      {others.map((m) => (
        <Card key={m.id} title={`${m.avatar ?? ''} ${m.display_name}’s week`}>
          <div className="flex flex-wrap gap-1.5">
            {weekDays.map((d) => {
              const mode = officeMode(m.id, d, days, usual)
              return (
                <span key={d} className={`rounded-full px-2.5 py-1 text-xs font-bold ${mode === 'home' ? 'bg-stone-100 text-stone-600' : 'bg-sky-100 text-sky-800'}`}>
                  {WEEKDAYS[weekday(d) - 1]} {OFFICE_ICON[mode]}
                </span>
              )
            })}
          </div>
        </Card>
      ))}
    </>
  )
}
