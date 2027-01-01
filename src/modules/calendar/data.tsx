import { useEffect, useState } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { addDays, itemsBetween, kindColor, KINDS, OFFICE_ICON, officeMode, type CalendarItem, type ItemKind } from '../../core/calendar/calendar'
import { useCalendarEvents, useOffice } from '../../core/calendar/hooks'
import { useFinance } from '../../core/finance/hooks'
import { useMealSlots } from '../../core/meals/hooks'
import { useNotes } from '../../core/notes/hooks'
import { useCompleteTask, useTasks } from '../../core/tasks/hooks'
import type { Member } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'

/** Today as 'YYYY-MM-DD' in the phone's own time. */
export const todayIso = () => new Date().toLocaleDateString('en-CA')

/** Everything the calendar shows between two days, from every tab, plus office days. */
export function useCalendarData(from: string, to: string) {
  const { household } = useHousehold()
  const events = useCalendarEvents(household.id)
  const tasks = useTasks(household.id, ['chores', 'cats', 'meds'])
  const slots = useMealSlots(household.id, from, to)
  const notes = useNotes(household.id)
  const finance = useFinance(household.id)
  const office = useOffice(household.id, addDays(from, -7), addDays(to, 7))
  const members = useHouseholdMembers(household.id).data ?? []
  const today = todayIso()
  const items = itemsBetween(
    {
      events: events.data ?? [],
      tasks: tasks.data ?? [],
      slots: slots.data ?? [],
      notes: notes.data ?? [],
      cards: finance.data?.cards ?? [],
      bills: finance.data?.bills ?? [],
      paid: finance.data?.paid ?? [],
      statements: finance.data?.statements ?? [],
    },
    from,
    to,
    today,
  )
  /** Who's in the office on a day, and how they're getting there. */
  const inOffice = (day: string) =>
    members.filter((m) => m.role === 'adult').flatMap((m) => {
      const mode = officeMode(m.id, day, office.data?.days ?? [], office.data?.usual ?? [])
      return mode === 'home' ? [] : [{ member: m, mode }]
    })
  return { items, inOffice, members, today, meds: (tasks.data ?? []).filter((t) => t.area === 'meds'), finance: finance.data, slots: slots.data ?? [], loading: events.isLoading || tasks.isLoading }
}

/** Which kinds are shown (chips at the top); remembered on this phone. */
export function useShownKinds() {
  const [hidden, setHidden] = useState<ItemKind[]>(() => JSON.parse(localStorage.getItem('calendar.hidden') ?? '[]'))
  const [officeHidden, setOfficeHidden] = useState(() => localStorage.getItem('calendar.office') === 'off')
  useEffect(() => localStorage.setItem('calendar.hidden', JSON.stringify(hidden)), [hidden])
  useEffect(() => localStorage.setItem('calendar.office', officeHidden ? 'off' : 'on'), [officeHidden])
  return {
    shown: (k: ItemKind) => !hidden.includes(k),
    toggle: (k: ItemKind) => setHidden(hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k]),
    officeShown: !officeHidden,
    toggleOffice: () => setOfficeHidden(!officeHidden),
  }
}

export function KindChips({ kinds }: { kinds: ReturnType<typeof useShownKinds> }) {
  const chip = (on: boolean) => `inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] font-bold ${on ? 'border-stone-200 bg-white text-stone-700' : 'border-transparent bg-stone-100 text-stone-400 line-through'}`
  return (
    <div role="group" aria-label="Show on the calendar" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
      {KINDS.slice(0, 1).map((k) => (
        <button key={k.key} type="button" aria-pressed={kinds.shown(k.key)} onClick={() => kinds.toggle(k.key)} className={chip(kinds.shown(k.key))}>
          <span aria-hidden className="size-2 rounded-full" style={{ background: k.color }} /> {k.icon} {k.label}
        </button>
      ))}
      <button type="button" aria-pressed={kinds.officeShown} onClick={kinds.toggleOffice} className={chip(kinds.officeShown)}>
        🏢 Office
      </button>
      {KINDS.slice(1).map((k) => (
        <button key={k.key} type="button" aria-pressed={kinds.shown(k.key)} onClick={() => kinds.toggle(k.key)} className={chip(kinds.shown(k.key))}>
          <span aria-hidden className="size-2 rounded-full" style={{ background: k.color }} /> {k.icon} {k.label}
        </button>
      ))}
    </div>
  )
}

/** "🐻 🏢 office · 🚆" for whoever is in the office that day. */
export function OfficeTags({ people, short = false }: { people: { member: Member; mode: 'drive' | 'train' | 'home' }[]; short?: boolean }) {
  if (!people.length) return null
  return (
    <>
      {people.map(({ member, mode }) => (
        <span key={member.id} className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-extrabold text-sky-800" title={`${member.display_name} in the office · ${mode === 'train' ? 'train' : 'driving'}`}>
          {member.avatar ?? member.display_name[0]} 🏢{short ? '' : ' office ·'} {OFFICE_ICON[mode]}
        </span>
      ))}
    </>
  )
}

const timeLabel = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`
}
export const timeOf = timeLabel

const KIND_WORD: Record<ItemKind, string> = { event: 'All day', chore: 'Chore', cat: 'Cats', meal: 'Dinner', money: 'Due', note: 'Today' }

/** One line in a day's list: colour bar, time, what, who, and a tick for chores. */
export function ItemRow({ item, members, onOpen }: { item: CalendarItem; members: Member[]; onOpen?: (item: CalendarItem) => void }) {
  const { household, member } = useHousehold()
  const complete = useCompleteTask(household.id)
  const who = (item.who ?? []).map((id) => members.find((m) => m.id === id)).filter((m): m is Member => !!m)
  return (
    <li className="flex items-center gap-2.5 py-2">
      <span aria-hidden className="w-1 self-stretch rounded-full" style={{ background: kindColor(item.kind) }} />
      <span className="w-14 shrink-0 text-xs font-extrabold text-stone-500">{item.time ? timeLabel(item.time) : item.kind === 'note' && item.sub === 'reminder' ? 'Remind' : KIND_WORD[item.kind]}</span>
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen?.(item)} disabled={!onOpen || !item.event}>
        <p className={`font-bold ${item.done ? 'text-stone-400 line-through' : ''}`}>
          {item.emoji ? `${item.emoji} ` : ''}
          {item.title}
          {item.late ? <span className="ml-1.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[11px] font-extrabold text-rose-800">{item.late} day{item.late === 1 ? '' : 's'} late</span> : null}
          {item.tag ? <span className="ml-1.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[11px] font-extrabold text-rose-800">{item.tag}</span> : null}
        </p>
        {item.sub && <p className="truncate text-xs text-stone-500">{item.sub}</p>}
      </button>
      {who.length > 0 && (
        <span className="flex -space-x-1">
          {who.map((m) => (
            <MemberAvatar key={m.id} member={m} size="sm" />
          ))}
        </span>
      )}
      {item.taskId && (
        <button
          type="button"
          aria-label={item.done ? `${item.title} done` : `Done: ${item.title}`}
          disabled={item.done || complete.isPending}
          onClick={() => complete.mutate({ taskId: item.taskId!, memberId: member.id })}
          className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-black ${item.done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-stone-300 text-stone-400 hover:border-emerald-500'}`}
        >
          ✓
        </button>
      )}
    </li>
  )
}
