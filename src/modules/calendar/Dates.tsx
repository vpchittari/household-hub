import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { addDays, daysBetween, occurrences, yearsLabel } from '../../core/calendar/calendar'
import { useCalendarEvents, useDeleteEvent, useSaveEvent } from '../../core/calendar/hooks'
import type { CalendarEvent, CalendarEventKind } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { todayIso } from './data'
import { chipClass, EventSheet } from './EventSheet'

const KIND: Record<Exclude<CalendarEventKind, 'event'>, { icon: string; label: string }> = {
  birthday: { icon: '🎂', label: 'Birthday' },
  anniversary: { icon: '💍', label: 'Anniversary' },
  yearly: { icon: '⭐', label: 'Other yearly' },
}
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', o)

/** Birthdays, anniversaries and other dates that come round every year, plus other repeating events. */
export function DatesScreen() {
  const { household } = useHousehold()
  const events = useCalendarEvents(household.id).data ?? []
  const today = todayIso()
  const [editing, setEditing] = useState<CalendarEvent | 'new' | null>(null)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
  const next = (ev: CalendarEvent) => occurrences(ev, today, addDays(today, 800))[0] ?? null
  const yearly = events
    .filter((e) => e.kind !== 'event')
    .map((e) => ({ e, on: next(e) }))
    .sort((a, b) => (a.on ?? '9999').localeCompare(b.on ?? '9999'))
  const repeating = events.filter((e) => e.kind === 'event' && e.repeat !== 'none')

  return (
    <>
      <div className="pt-2">
        <div className="flex items-center justify-between">
          <Link to="/calendar" className="-ml-1 inline-flex items-center text-sm font-semibold text-stone-500">
            <ChevronLeft aria-hidden className="size-4" /> Calendar
          </Link>
          <button type="button" className="rounded-full border-[1.5px] border-brand-100 bg-white px-3 py-1 text-[13px] font-bold text-brand-700" onClick={() => setEditing('new')}>
            ＋ Add a date
          </button>
        </div>
        <h1 className="mt-1 text-2xl font-bold">🎂 Dates to remember</h1>
        <p className="text-sm text-stone-500">Birthdays, anniversaries and anything else every year. They show on the calendar and on Home when they come round.</p>
      </div>
      {yearly.length === 0 ? (
        <Card>
          <p className="text-stone-600">Nothing yet. Add birthdays and anniversaries once and they come round every year.</p>
          <Button className="mt-3 w-full" onClick={() => setEditing('new')}>
            ＋ Add a date
          </Button>
        </Card>
      ) : (
        <Card className="py-1">
          <ul className="divide-y divide-stone-100" aria-label="Dates to remember">
            {yearly.map(({ e, on }) => {
              const days = on ? daysBetween(today, on) : null
              return (
                <li key={e.id}>
                  <button type="button" className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => setEditing(e)}>
                    <span className="text-2xl">{e.emoji ?? KIND[e.kind as keyof typeof KIND].icon}</span>
                    <span className="min-w-0 flex-1">
                      <b>{e.title}</b>
                      <span className="block text-xs text-stone-500">
                        {fmt(e.starts_on, { month: 'long', day: 'numeric' })}
                        {on && yearsLabel(e, on) ? ` · ${yearsLabel(e, on)}` : ''}
                      </span>
                    </span>
                    {days !== null && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${days <= 7 ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-600'}`}>
                        {days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
      {repeating.length > 0 && (
        <Card title="Other repeating events">
          <ul className="divide-y divide-stone-100">
            {repeating.map((e) => (
              <li key={e.id}>
                <button type="button" className="flex w-full justify-between py-2 text-left text-sm" onClick={() => setEditingEvent(e)}>
                  <span>
                    {e.emoji} <b>{e.title}</b>
                  </span>
                  <span className="text-stone-500">every {e.repeat.replace('ly', '')}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {editing && <DateSheet date={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {editingEvent && <EventSheet event={editingEvent} onClose={() => setEditingEvent(null)} />}
    </>
  )
}

/** A birthday, anniversary or other yearly date: who or what, the day, and the year if you know it. */
function DateSheet({ date, onClose }: { date: CalendarEvent | null; onClose: () => void }) {
  const { household } = useHousehold()
  const save = useSaveEvent(household.id)
  const remove = useDeleteEvent(household.id)
  const [kind, setKind] = useState<Exclude<CalendarEventKind, 'event'>>((date?.kind as Exclude<CalendarEventKind, 'event'>) ?? 'birthday')
  const [name, setName] = useState(date ? (date.kind === 'birthday' ? date.title.replace(/[’']s birthday$/, '') : date.title) : '')
  const [day, setDay] = useState(date?.starts_on ?? todayIso())
  const [knowYear, setKnowYear] = useState(date ? !!date.year : false)
  const [remind, setRemind] = useState<CalendarEvent['remind']>(date?.remind ?? 'day_before')
  const title = kind === 'birthday' ? `${name.trim()}’s birthday` : name.trim()
  const submit = () =>
    save.mutate(
      {
        id: date?.id,
        title,
        emoji: KIND[kind].icon,
        kind,
        starts_on: day,
        start_time: null,
        minutes: null,
        who: date?.who ?? [],
        repeat: 'yearly',
        repeat_until: null,
        year: knowYear ? Number(day.slice(0, 4)) : null,
        remind,
        place: null,
        note: date?.note ?? null,
        uid: date?.uid ?? null,
      },
      { onSuccess: onClose },
    )
  return (
    <Sheet title={date ? date.title : 'Add a date'} onClose={onClose}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="What kind">
        {(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} className={chipClass(kind === k)} onClick={() => setKind(k)}>
            {KIND[k].icon} {KIND[k].label}
          </button>
        ))}
      </div>
      <TextField label={kind === 'birthday' ? 'Whose birthday' : 'What'} value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'birthday' ? 'Mom' : kind === 'anniversary' ? 'Our anniversary' : 'Mochi’s gotcha day'} />
      <TextField label="Date" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={knowYear} onChange={(e) => setKnowYear(e.target.checked)} className="size-5 accent-brand-700" />
        The year is right ({kind === 'birthday' ? 'to say “turns 61”' : 'to count the years'})
      </label>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-stone-700">Remind on Home</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Remind">
          {(
            [
              ['none', 'No'],
              ['day', 'On the day'],
              ['day_before', 'Day before too'],
            ] as const
          ).map(([r, label]) => (
            <button key={r} type="button" aria-pressed={remind === r} className={chipClass(remind === r)} onClick={() => setRemind(r)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <ErrorText error={save.error ?? remove.error} />
      <Button className="w-full" busy={save.isPending} disabled={!name.trim() || !day} onClick={submit}>
        {date ? 'Save' : 'Add'}
      </Button>
      {date && (
        <Button variant="ghost" className="w-full text-rose-700" onClick={() => confirm(`Remove ${date.title}?`) && remove.mutate(date.id, { onSuccess: onClose })}>
          Remove
        </Button>
      )}
    </Sheet>
  )
}
