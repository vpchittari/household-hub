import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { addDays, daysFrom, kindColor, weekStart, type CalendarItem } from '../../core/calendar/calendar'
import type { CalendarEvent } from '../../lib/database.types'
import { Card } from '../../ui/Card'
import { ItemRow, KindChips, OfficeTags, todayIso, useCalendarData, useShownKinds } from './data'
import { EventSheet } from './EventSheet'

type View = 'month' | 'week' | 'list'
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', o)
const monthStartOf = (d: string) => `${d.slice(0, 7)}-01`
const addMonths = (d: string, n: number) => {
  const [y, m] = d.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1 + n, 1))
  return t.toISOString().slice(0, 10)
}

/** The phone calendar: a month with dots, a week, or a list of what's coming. */
export function PhoneCalendar() {
  const today = todayIso()
  const [view, setView] = useState<View>(() => (localStorage.getItem('calendar.view') as View) || 'month')
  const [anchor, setAnchor] = useState(today)
  const [selected, setSelected] = useState(today)
  const [editing, setEditing] = useState<{ event?: CalendarEvent; day?: string } | null>(null)
  const kinds = useShownKinds()
  const pick = (v: View) => {
    setView(v)
    localStorage.setItem('calendar.view', v)
  }

  // The days the view covers.
  const gridStart = weekStart(monthStartOf(anchor))
  const range = view === 'month' ? [gridStart, addDays(gridStart, 41)] : view === 'week' ? [weekStart(anchor), addDays(weekStart(anchor), 6)] : [today, addDays(today, 30)]
  const data = useCalendarData(range[0], range[1])
  const items = data.items.filter((i) => kinds.shown(i.kind))
  const on = (d: string) => items.filter((i) => i.date === d)
  const open = (i: CalendarItem) => i.event && setEditing({ event: i.event })
  const office = (d: string) => (kinds.officeShown ? data.inOffice(d) : [])

  const step = (n: number) => setAnchor(view === 'month' ? addMonths(monthStartOf(anchor), n) : addDays(anchor, 7 * n))
  const title = view === 'list' ? 'Coming up' : view === 'month' ? fmt(monthStartOf(anchor), { month: 'long', ...(anchor.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) }) : `${fmt(range[0], { month: 'short', day: 'numeric' })} – ${fmt(range[1], { month: 'short', day: 'numeric' })}`

  const dayList = (d: string, label?: string) => {
    const list = on(d)
    const people = office(d)
    if (!list.length && !people.length && view === 'list') return null
    return (
      <section key={d} aria-label={fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}>
        <div className="mx-1 mt-4 mb-1.5 flex items-center justify-between gap-2">
          <h2 className="text-[12.5px] font-extrabold tracking-wider text-stone-500 uppercase">
            {label ?? (d === today ? 'Today · ' : d === addDays(today, 1) ? 'Tomorrow · ' : '')}
            {fmt(d, { weekday: 'short', month: 'short', day: 'numeric' })}
          </h2>
          <span className="flex gap-1">
            <OfficeTags people={people} />
          </span>
        </div>
        {list.length > 0 ? (
          <Card className="py-1">
            <ul className="divide-y divide-stone-100">
              {list.map((i) => (
                <ItemRow key={i.id} item={i} members={data.members} onOpen={open} />
              ))}
            </ul>
          </Card>
        ) : (
          view !== 'list' && <p className="mx-1 text-sm text-stone-400">Nothing planned.</p>
        )}
      </section>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between pt-2">
        <h1 className="text-2xl font-bold">{title}</h1>
        <div className="flex items-center gap-1">
          <button type="button" className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-600" onClick={() => (setAnchor(today), setSelected(today))}>
            Today
          </button>
          {view !== 'list' && (
            <>
              <button type="button" aria-label="Earlier" className="flex size-9 items-center justify-center rounded-full text-stone-500" onClick={() => step(-1)}>
                <ChevronLeft className="size-5" />
              </button>
              <button type="button" aria-label="Later" className="flex size-9 items-center justify-center rounded-full text-stone-500" onClick={() => step(1)}>
                <ChevronRight className="size-5" />
              </button>
            </>
          )}
        </div>
      </div>
      <div className="grid grid-cols-3 rounded-2xl bg-stone-100 p-1" role="group" aria-label="View">
        {(['month', 'week', 'list'] as View[]).map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => pick(v)} className={`rounded-xl py-2 text-sm font-bold capitalize ${view === v ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}>
            {v}
          </button>
        ))}
      </div>
      <KindChips kinds={kinds} />

      {view === 'month' && (
        <>
          <div className="grid grid-cols-7 gap-0.5 text-center" role="grid" aria-label="Month">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <div key={i} className="py-1 text-[11px] font-extrabold text-stone-400">
                {d}
              </div>
            ))}
            {daysFrom(gridStart, addDays(gridStart, 41)).map((d) => {
              const list = on(d)
              const inMonth = d.slice(0, 7) === anchor.slice(0, 7)
              const people = office(d)
              const kindsOn = [...new Set(list.map((i) => i.kind))]
              return (
                <button
                  key={d}
                  type="button"
                  role="gridcell"
                  aria-label={`${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}: ${list.length} thing${list.length === 1 ? '' : 's'}${people.length ? `, ${people.map((p) => p.member.display_name).join(' and ')} in the office` : ''}`}
                  aria-selected={d === selected}
                  onClick={() => setSelected(d)}
                  className={`relative h-12 rounded-xl pt-1 text-sm font-bold ${d === today ? 'bg-brand-700 text-white' : inMonth ? '' : 'text-stone-300'} ${d === selected && d !== today ? 'ring-2 ring-brand-700' : ''}`}
                >
                  {people.length > 0 && (
                    <span aria-hidden className="absolute top-0.5 right-0.5 text-[10px] leading-none">
                      {people[0].mode === 'train' ? '🚆' : '🚗'}
                    </span>
                  )}
                  {Number(d.slice(8))}
                  <span className="mt-1 flex h-1.5 justify-center gap-0.5">
                    {kindsOn.slice(0, 4).map((k) => (
                      <span key={k} className={`size-1.5 rounded-full ${d === today ? 'ring-1 ring-white' : ''}`} style={{ background: kindColor(k) }} />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
          {dayList(selected)}
        </>
      )}
      {view === 'week' && daysFrom(range[0], range[1]).map((d) => dayList(d))}
      {view === 'list' && (
        <>
          {daysFrom(range[0], range[1]).map((d) => dayList(d))}
          {items.length === 0 && <Card>Nothing coming up in the next month.</Card>}
        </>
      )}

      <div className="flex gap-2 pt-2 text-sm font-bold">
        <Link to="office" className="flex-1 rounded-2xl bg-white px-3 py-2.5 text-center shadow-soft ring-1 ring-stone-900/5">
          🏢 Office days
        </Link>
        <Link to="dates" className="flex-1 rounded-2xl bg-white px-3 py-2.5 text-center shadow-soft ring-1 ring-stone-900/5">
          🎂 Dates to remember
        </Link>
      </div>

      <button
        type="button"
        aria-label="New event"
        onClick={() => setEditing({ day: view === 'month' ? selected : today })}
        className="fixed right-5 bottom-24 z-10 flex size-14 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg lg:hidden"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      >
        <Plus className="size-7" />
      </button>
      {editing && <EventSheet event={editing.event} day={editing.day} onClose={() => setEditing(null)} />}
    </>
  )
}
