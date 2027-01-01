import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { usePets } from '../../core/household/hooks'
import { addDays, daysFrom, kindColor, weekStart, type CalendarItem } from '../../core/calendar/calendar'
import { budgetUse } from '../../core/finance/finance'
import { dollars } from '../../core/finance/hooks'
import { useShopping } from '../../core/notes/hooks'
import { getStatus, type IntervalUnit } from '../../core/tasks/schedule'
import { useCompleteTask } from '../../core/tasks/hooks'
import type { CalendarEvent, TaskWithStatus } from '../../lib/database.types'
import { greeting } from '../home/greeting'
import { ItemRow, KindChips, OfficeTags, timeOf, todayIso, useCalendarData, useShownKinds } from './data'
import { EventSheet } from './EventSheet'

type View = 'day' | 'week' | 'month'
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', o)
const HOUR = 46
const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** iPad and computer: the week (or month, or a day) in the middle, today's jobs and what's coming on the right. */
export function Dashboard() {
  const { member } = useHousehold()
  const today = todayIso()
  const [view, setView] = useState<View>(() => (localStorage.getItem('calendar.desk') as View) || 'week')
  const [anchor, setAnchor] = useState(today)
  const [editing, setEditing] = useState<{ event?: CalendarEvent; day?: string } | null>(null)
  const kinds = useShownKinds()
  const pick = (v: View) => {
    setView(v)
    localStorage.setItem('calendar.desk', v)
  }
  const monthGrid = weekStart(`${anchor.slice(0, 7)}-01`)
  const range: [string, string] = view === 'day' ? [anchor, anchor] : view === 'week' ? [weekStart(anchor), addDays(weekStart(anchor), 6)] : [monthGrid, addDays(monthGrid, 41)]
  // Also load the next week, for the side panel.
  const data = useCalendarData(range[0] < today ? range[0] : today, range[1] > addDays(today, 7) ? range[1] : addDays(today, 7))
  const items = data.items.filter((i) => kinds.shown(i.kind))
  const on = (d: string) => items.filter((i) => i.date === d)
  const open = (i: CalendarItem) => i.event && setEditing({ event: i.event })
  const office = (d: string) => (kinds.officeShown ? data.inOffice(d) : [])
  const step = (n: number) => {
    if (view === 'day') setAnchor(addDays(anchor, n))
    else if (view === 'week') setAnchor(addDays(anchor, 7 * n))
    else {
      const [y, m] = anchor.split('-').map(Number)
      setAnchor(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10))
    }
  }
  const label = view === 'day' ? fmt(anchor, { weekday: 'long', month: 'short', day: 'numeric' }) : view === 'week' ? `${fmt(range[0], { month: 'short', day: 'numeric' })} – ${fmt(range[1], { day: 'numeric', ...(range[0].slice(5, 7) !== range[1].slice(5, 7) ? { month: 'short' } : {}) })}` : fmt(`${anchor.slice(0, 7)}-15`, { month: 'long', year: 'numeric' })

  return (
    <div className="grid gap-5 pt-2 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-stone-500">
              {fmt(today, { weekday: 'long', month: 'long', day: 'numeric' })} <OfficeTags people={data.inOffice(today).filter((p) => p.member.id !== member.id)} />
            </p>
            <h1 className="text-[28px] leading-tight font-bold">
              {greeting(new Date())}, {member.display_name}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="grid grid-cols-3 rounded-2xl bg-stone-100 p-1" role="group" aria-label="View">
              {(['day', 'week', 'month'] as View[]).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => pick(v)} className={`rounded-xl px-4 py-1.5 text-sm font-bold capitalize ${view === v ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}>
                  {v}
                </button>
              ))}
            </div>
            <div className="flex items-center rounded-2xl bg-white px-1 shadow-soft ring-1 ring-stone-900/5">
              <button type="button" aria-label="Earlier" className="p-2 text-stone-500" onClick={() => step(-1)}>
                <ChevronLeft className="size-4" />
              </button>
              <button type="button" className="min-w-28 text-sm font-bold" onClick={() => setAnchor(today)} title="Back to today">
                {label}
              </button>
              <button type="button" aria-label="Later" className="p-2 text-stone-500" onClick={() => step(1)}>
                <ChevronRight className="size-4" />
              </button>
            </div>
            <button type="button" className="rounded-xl bg-brand-700 px-4 py-2 font-bold text-white" onClick={() => setEditing({ day: view === 'day' ? anchor : today })}>
              ＋ Event
            </button>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <KindChips kinds={kinds} />
          <Link to="office" className="ml-auto shrink-0 pt-1 text-sm font-bold whitespace-nowrap text-brand-700">
            🏢 Office days
          </Link>
          <Link to="dates" className="shrink-0 pt-1 text-sm font-bold whitespace-nowrap text-brand-700">
            🎂 Dates
          </Link>
        </div>
        {view === 'week' && <WeekGrid days={daysFrom(range[0], range[1])} on={on} office={office} today={today} onOpen={open} onAdd={(day) => setEditing({ day })} />}
        {view === 'month' && <MonthGrid start={monthGrid} month={anchor.slice(0, 7)} on={on} office={office} today={today} onDay={(d) => (setAnchor(d), pick('day'))} />}
        {view === 'day' && (
          <div className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5">
            <div className="mb-2 flex gap-1">
              <OfficeTags people={office(anchor)} />
            </div>
            {on(anchor).length ? (
              <ul className="divide-y divide-stone-100">
                {on(anchor).map((i) => (
                  <ItemRow key={i.id} item={i} members={data.members} onOpen={open} />
                ))}
              </ul>
            ) : (
              <p className="text-stone-500">Nothing planned.</p>
            )}
          </div>
        )}
      </div>
      <SidePanel data={data} today={today} onOpen={open} />
      {editing && <EventSheet event={editing.event} day={editing.day} onClose={() => setEditing(null)} />}
    </div>
  )
}

type Office = ReturnType<typeof useCalendarData>['inOffice']

function WeekGrid({ days, on, office, today, onOpen, onAdd }: { days: string[]; on: (d: string) => CalendarItem[]; office: Office; today: string; onOpen: (i: CalendarItem) => void; onAdd: (day: string) => void }) {
  const timed = days.flatMap((d) => on(d).filter((i) => i.time))
  const first = Math.min(8, ...timed.map((i) => Math.floor(mins(i.time!) / 60)))
  const last = Math.max(21, ...timed.map((i) => Math.ceil((mins(i.time!) + (i.minutes ?? 60)) / 60)))
  const hours = Array.from({ length: last - first }, (_, i) => first + i)
  const cols = 'grid-cols-[52px_repeat(7,minmax(0,1fr))]'
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-stone-900/5" role="grid" aria-label="Week">
      <div className={`grid ${cols} border-b border-stone-100`}>
        <div />
        {days.map((d) => (
          <div key={d} className="px-1 py-2 text-center">
            <p className="text-xs font-extrabold text-stone-500">{fmt(d, { weekday: 'short' })}</p>
            <p className={`mx-auto mt-0.5 flex size-9 items-center justify-center rounded-full text-xl font-bold ${d === today ? 'bg-brand-700 text-white' : ''}`}>{Number(d.slice(8))}</p>
            <div className="mt-1 flex min-h-5 flex-wrap justify-center gap-1">
              <OfficeTags people={office(d)} short />
            </div>
          </div>
        ))}
      </div>
      <div className={`grid ${cols} border-b border-stone-100`}>
        <div className="pt-1.5 pr-1.5 text-right text-[10.5px] font-extrabold text-stone-400">all day</div>
        {days.map((d) => (
          <div key={d} className={`min-w-0 space-y-1 border-l border-stone-50 p-1 ${d === today ? 'bg-brand-50' : ''}`}>
            {on(d)
              .filter((i) => !i.time)
              .map((i) => (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => onOpen(i)}
                  title={[i.title, i.sub].filter(Boolean).join(' · ')}
                  className={`block w-full truncate rounded-lg border-l-[3px] px-1.5 py-0.5 text-left text-[11.5px] font-bold ${i.done ? 'text-stone-400 line-through' : ''}`}
                  style={{ borderColor: kindColor(i.kind), background: `color-mix(in oklab, ${kindColor(i.kind)} 14%, var(--color-white))` }}
                >
                  {i.emoji} {i.title}
                </button>
              ))}
          </div>
        ))}
      </div>
      <div className="relative">
        {hours.map((h) => (
          <div key={h} className={`grid ${cols}`} style={{ height: HOUR }}>
            <div className="pt-0.5 pr-1.5 text-right text-[10.5px] font-extrabold text-stone-400">{timeOf(`${String(h).padStart(2, '0')}:00`).replace(' ', '')}</div>
            {days.map((d) => (
              <button key={d} type="button" aria-label={`Add an event ${fmt(d, { weekday: 'long' })} at ${timeOf(`${String(h).padStart(2, '0')}:00`)}`} onClick={() => onAdd(d)} className={`border-t border-l border-stone-50 ${d === today ? 'bg-brand-50/60' : ''}`} />
            ))}
          </div>
        ))}
        {days.map((d, col) => {
          // Side by side when events overlap.
          const list = on(d).filter((i) => i.time)
          const lanes: number[] = []
          const placed = list.map((i) => {
            const start = mins(i.time!)
            const end = start + (i.minutes ?? 60)
            let lane = lanes.findIndex((e) => e <= start)
            if (lane < 0) lane = lanes.length
            lanes[lane] = end
            return { i, start, end, lane }
          })
          return placed.map(({ i, start, end, lane }) => (
            <button
              key={i.id}
              type="button"
              onClick={() => onOpen(i)}
              className="absolute overflow-hidden rounded-lg border-l-4 px-1.5 py-1 text-left text-[11.5px] leading-tight font-bold"
              style={{
                top: ((start - first * 60) / 60) * HOUR + 1,
                height: Math.max(22, ((end - start) / 60) * HOUR - 2),
                left: `calc(52px + (100% - 52px) * ${col} / 7 + (100% - 52px) / 7 * ${lane} / ${lanes.length} + 2px)`,
                width: `calc((100% - 52px) / 7 / ${lanes.length} - 4px)`,
                borderColor: kindColor(i.kind),
                background: `color-mix(in oklab, ${kindColor(i.kind)} 16%, var(--color-white))`,
              }}
            >
              {i.emoji} {i.title}
              <span className="block text-[10.5px] font-semibold text-stone-500">{[timeOf(i.time!), i.sub].filter(Boolean).join(' · ')}</span>
            </button>
          ))
        })}
        {days.includes(today) && nowMin >= first * 60 && nowMin <= last * 60 && (
          <div aria-hidden className="absolute right-0 left-[52px] h-0.5 bg-rose-500" style={{ top: ((nowMin - first * 60) / 60) * HOUR }}>
            <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-rose-500" />
          </div>
        )}
      </div>
    </div>
  )
}

function MonthGrid({ start, month, on, office, today, onDay }: { start: string; month: string; on: (d: string) => CalendarItem[]; office: Office; today: string; onDay: (d: string) => void }) {
  return (
    <div className="grid grid-cols-7 overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-stone-900/5" role="grid" aria-label="Month">
      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
        <div key={d} className="border-b border-stone-100 py-1.5 text-center text-xs font-extrabold text-stone-500">
          {d}
        </div>
      ))}
      {daysFrom(start, addDays(start, 41)).map((d) => {
        const list = on(d)
        return (
          <button key={d} type="button" onClick={() => onDay(d)} className={`min-h-28 min-w-0 border-t border-l border-stone-50 p-1 text-left ${d.slice(0, 7) === month ? '' : 'opacity-40'} ${d === today ? 'bg-brand-50' : ''}`}>
            <span className="flex items-center justify-between">
              <span className={`flex size-6 items-center justify-center rounded-full text-sm font-bold ${d === today ? 'bg-brand-700 text-white' : ''}`}>{Number(d.slice(8))}</span>
              <span className="flex gap-0.5">
                <OfficeTags people={office(d)} short />
              </span>
            </span>
            {list.slice(0, 3).map((i) => (
              <span key={i.id} className={`mt-0.5 block truncate rounded border-l-2 px-1 text-[11px] font-semibold ${i.done ? 'text-stone-400 line-through' : ''}`} style={{ borderColor: kindColor(i.kind) }}>
                {i.time ? `${timeOf(i.time).replace(' ', '')} ` : ''}
                {i.emoji} {i.title}
              </span>
            ))}
            {list.length > 3 && <span className="mt-0.5 block text-[11px] font-bold text-stone-500">+{list.length - 3} more</span>}
          </button>
        )
      })}
    </div>
  )
}

function SidePanel({ data, today, onOpen }: { data: ReturnType<typeof useCalendarData>; today: string; onOpen: (i: CalendarItem) => void }) {
  const { household } = useHousehold()
  const shopping = useShopping(household.id).data ?? []
  const urgent = shopping.filter((s) => s.list === 'urgent' && !s.bought_at)
  const todays = data.items.filter((i) => i.date === today)
  const jobs = todays.filter((i) => i.kind === 'chore' || i.kind === 'cat')
  const dinner = todays.filter((i) => i.kind === 'meal')
  const week = addDays(today, 7)
  const due = data.items.filter((i) => i.kind === 'money' && i.date >= today && i.date <= week)
  const coming = data.items.filter((i) => (i.kind === 'event' || i.kind === 'note') && i.date > today && i.date <= week).slice(0, 6)
  const budget = data.finance ? budgetUse(data.finance.budget, data.finance.uploads, today).filter((u) => ['groceries', 'food delivery'].includes(u.line.money_category.toLowerCase())) : []
  const box = 'rounded-3xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5'
  const head = (title: string, to?: string, link?: string) => (
    <div className="mb-1 flex items-center justify-between">
      <h2 className="text-[12px] font-black tracking-wider text-stone-500 uppercase">{title}</h2>
      {to && (
        <Link to={to} className="text-sm font-bold text-brand-700">
          {link} ›
        </Link>
      )}
    </div>
  )
  return (
    <aside className="space-y-3" aria-label="Today">
      <section className={box}>
        {head('Today’s jobs', '/chores', 'Chores')}
        {jobs.length ? (
          <ul className="divide-y divide-stone-100">
            {jobs.map((i) => (
              <ItemRow key={i.id} item={i} members={data.members} />
            ))}
          </ul>
        ) : (
          <p className="py-1 text-sm text-stone-500">Nothing due today 🎉</p>
        )}
        <CatMeds meds={data.meds} />
      </section>
      <section className={box}>
        {head('Tonight', '/kitchen/meals', 'Meals')}
        {dinner.length ? dinner.map((i) => <p key={i.id} className="py-1 font-bold">{i.emoji} {i.title}</p>) : <p className="py-1 text-sm text-stone-500">No dinner planned yet.</p>}
        {todays
          .filter((i) => i.kind === 'event' && i.time && i.time >= '17:00')
          .map((i) => (
            <button key={i.id} type="button" onClick={() => onOpen(i)} className="block py-1 text-left text-sm">
              📅 <b>{i.title}</b> at {timeOf(i.time!)}
            </button>
          ))}
      </section>
      <section className={box}>
        {head('Money this week', '/finance', 'Finance')}
        {due.length ? (
          due.map((i) => (
            <p key={i.id} className="flex justify-between py-1 text-sm">
              <span>
                {i.emoji} {i.title} {fmt(i.date, { weekday: 'short' })}
              </span>
              <b>{i.sub?.split(' · ')[0]}</b>
            </p>
          ))
        ) : (
          <p className="py-1 text-sm text-stone-500">Nothing due this week.</p>
        )}
        {budget.map((u) => (
          <div key={u.line.id} className="mt-2">
            <p className="text-xs text-stone-500">
              {u.line.emoji} {u.line.name} {dollars(u.spent)} of {dollars(u.line.amount)}
            </p>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
              <div className={`h-full rounded-full ${u.share > 1 ? 'bg-rose-500' : u.share >= 0.75 ? 'bg-amber-500' : 'bg-brand-700'}`} style={{ width: `${Math.min(1, u.share) * 100}%` }} />
            </div>
          </div>
        ))}
      </section>
      <section className={box}>
        {head('Coming up')}
        {coming.map((i) => (
          <button key={i.id} type="button" onClick={() => onOpen(i)} className="flex w-full items-center justify-between gap-2 py-1 text-left text-sm">
            <span className="truncate">
              {i.emoji} {i.title}
            </span>
            <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-600">{fmt(i.date, { weekday: 'short' })}</span>
          </button>
        ))}
        {urgent.length > 0 && (
          <Link to="/notes/shopping" className="flex items-center justify-between py-1 text-sm">
            <span className="truncate">🛒 Urgent: {urgent.map((s) => s.name).join(', ')}</span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">{urgent.length}</span>
          </Link>
        )}
        {!coming.length && !urgent.length && <p className="py-1 text-sm text-stone-500">A quiet week.</p>}
      </section>
    </aside>
  )
}

/** Cat medicine as small icons to tick off (it isn't on the phone calendar). */
function CatMeds({ meds }: { meds: TaskWithStatus[] }) {
  const { household, member } = useHousehold()
  const pets = usePets(household.id).data ?? []
  const complete = useCompleteTask(household.id)
  if (!meds.length) return null
  const now = new Date()
  return (
    <div className="mt-2 border-t border-dashed border-orange-200 pt-2" aria-label="Cat meds">
      <p className="mb-1 text-[11px] font-black tracking-wider text-orange-700">💊 CAT MEDS</p>
      <div className="flex flex-wrap gap-2">
        {meds.map((t) => {
          const s = getStatus({ ...t, interval_unit: t.interval_unit as IntervalUnit }, now)
          const done = s.kind === 'upcoming' || s.kind === 'done-today'
          const pet = pets.find((p) => p.id === t.pet_id)
          return (
            <button
              key={t.id}
              type="button"
              disabled={done || complete.isPending}
              onClick={() => complete.mutate({ taskId: t.id, memberId: member.id })}
              title={`${t.title}${pet ? ` · ${pet.name}` : ''}: ${done ? 'given' : 'due'}`}
              aria-label={`${done ? 'Given' : 'Give'}: ${t.title}${pet ? `, ${pet.name}` : ''}`}
              className={`flex items-center gap-1.5 rounded-full border-2 py-1 pr-2.5 pl-1.5 text-xs font-bold ${done ? 'border-orange-400 bg-orange-400 text-white' : 'border-orange-200 text-stone-700 hover:border-orange-400'}`}
            >
              <span aria-hidden>{done ? '✓' : '💊'}</span>
              {t.title}
              {pet ? ` · ${pet.name}` : ''}
            </button>
          )
        })}
      </div>
    </div>
  )
}
