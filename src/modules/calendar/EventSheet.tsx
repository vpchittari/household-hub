import { useRef, useState } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { useDeleteEvent, useSaveEvent, type EventInput } from '../../core/calendar/hooks'
import { parseIcs, type InviteEvent } from '../../core/calendar/ics'
import type { CalendarEvent, CalendarEventKind, CalendarRepeat } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { ErrorText } from '../../ui/ErrorText'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { todayIso } from './data'

const DURATIONS: [number | null, string][] = [
  [30, '30 min'],
  [60, '1 hr'],
  [90, '1½ hr'],
  [120, '2 hr'],
  [180, '3 hr'],
]

export const chipClass = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm font-bold ${on ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-200 bg-white text-stone-600'}`

/** Add or change an event; or fill it in from an invite file (.ics). */
export function EventSheet({ event, day, kind = 'event', onClose }: { event?: CalendarEvent | null; day?: string; kind?: CalendarEventKind; onClose: () => void }) {
  const { household, member } = useHousehold()
  const adults = (useHouseholdMembers(household.id).data ?? []).filter((m) => m.role === 'adult')
  const save = useSaveEvent(household.id)
  const remove = useDeleteEvent(household.id)
  const file = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState(event?.title ?? '')
  const [emoji, setEmoji] = useState(event?.emoji ?? '')
  const [date, setDate] = useState(event?.starts_on ?? day ?? todayIso())
  const [allDay, setAllDay] = useState(event ? !event.start_time : kind !== 'event')
  const [time, setTime] = useState(event?.start_time?.slice(0, 5) ?? '18:00')
  const [minutes, setMinutes] = useState<number | null>(event?.minutes ?? 60)
  const [who, setWho] = useState<string[]>(event?.who ?? [])
  const [repeat, setRepeat] = useState<CalendarRepeat>(event?.repeat ?? (kind === 'event' ? 'none' : 'yearly'))
  const [remind, setRemind] = useState<CalendarEvent['remind']>(event?.remind ?? 'day')
  const [place, setPlace] = useState(event?.place ?? '')
  const [note, setNote] = useState(event?.note ?? '')
  const [uid, setUid] = useState<string | null>(event?.uid ?? null)
  const [many, setMany] = useState<InviteEvent[] | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const input = (): EventInput => ({
    title: title.trim(),
    emoji: emoji.trim() || null,
    kind: event?.kind ?? kind,
    starts_on: date,
    start_time: allDay ? null : time,
    minutes: allDay ? null : minutes,
    who,
    repeat,
    repeat_until: event?.repeat_until ?? null,
    year: event?.year ?? null,
    remind,
    place: place.trim() || null,
    note: note.trim() || null,
    uid,
  })
  const fromInvite = (e: InviteEvent) => {
    setTitle(e.title)
    setDate(e.starts_on)
    setAllDay(!e.start_time)
    if (e.start_time) setTime(e.start_time)
    setMinutes(e.minutes)
    setRepeat(e.repeat)
    setPlace(e.place ?? '')
    setNote(e.note ?? '')
    setUid(e.uid)
  }
  const readFile = async (f: File) => {
    setProblem(null)
    const found = parseIcs(await f.text())
    if (!found.length) setProblem('No events in that file. It should be an invite (.ics) from an email or a calendar app.')
    else if (found.length === 1) fromInvite(found[0])
    else setMany(found)
  }
  const addAll = async () => {
    for (const e of many!) {
      await save.mutateAsync({ title: e.title, emoji: null, kind: 'event', starts_on: e.starts_on, start_time: e.start_time, minutes: e.minutes, who: [], repeat: e.repeat, repeat_until: e.repeat_until, year: null, remind: 'day', place: e.place, note: e.note, uid: e.uid })
    }
    onClose()
  }

  if (many)
    return (
      <Sheet title={`${many.length} events in that file`} onClose={onClose}>
        <ul className="divide-y divide-stone-100 text-sm">
          {many.slice(0, 12).map((e, i) => (
            <li key={i} className="py-1.5">
              <b>{e.title}</b>
              <span className="block text-xs text-stone-500">
                {e.starts_on}
                {e.start_time ? ` · ${e.start_time}` : ' · all day'}
                {e.repeat !== 'none' ? ` · every ${e.repeat.replace('ly', '')}` : ''}
              </span>
            </li>
          ))}
        </ul>
        <ErrorText error={save.error} />
        <Button className="w-full" busy={save.isPending} onClick={addAll}>
          Add all {many.length}
        </Button>
        <Button variant="ghost" className="w-full" onClick={() => setMany(null)}>
          Cancel
        </Button>
      </Sheet>
    )

  return (
    <Sheet title={event ? 'Change event' : 'New event'} onClose={onClose}>
      {!event && (
        <>
          <button type="button" onClick={() => file.current?.click()} className="w-full rounded-2xl border border-dashed border-stone-300 px-3 py-2.5 text-left text-sm">
            📨 <b>From an invite file</b>
            <span className="block text-xs text-stone-500">An email invite or an event shared from Apple or Google Calendar (.ics). Save it to Files, then pick it here.</span>
          </button>
          <input ref={file} type="file" accept=".ics,text/calendar" hidden aria-label="Invite file" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0]).finally(() => (e.target.value = ''))} />
          {problem && <p className="text-sm text-rose-700">{problem}</p>}
          {uid && <p className="rounded-xl bg-brand-50 p-2 text-sm text-brand-800">✓ Filled in from the invite. Check it and add it.</p>}
        </>
      )}
      <div className="flex gap-2">
        <TextField label="Icon" className="w-20" value={emoji} onChange={(e) => setEmoji(e.target.value.slice(0, 4))} placeholder="📅" />
        <TextField label="What" className="flex-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Vet: Biscuit’s check-up" />
      </div>
      <TextField label="Day" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <label className="flex items-center justify-between text-sm font-semibold text-stone-700">
        All day
        <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="size-5 accent-brand-700" />
      </label>
      {!allDay && (
        <div className="flex items-end gap-2">
          <TextField label="Time" type="time" className="w-32" value={time} onChange={(e) => setTime(e.target.value)} />
          <div className="flex flex-1 flex-wrap gap-1" role="group" aria-label="How long">
            {DURATIONS.map(([m, label]) => (
              <button key={label} type="button" aria-pressed={minutes === m} className={chipClass(minutes === m)} onClick={() => setMinutes(m)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <p className="mb-1.5 text-sm font-semibold text-stone-700">Who</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Who">
          <button type="button" aria-pressed={who.length === 0} className={chipClass(who.length === 0)} onClick={() => setWho([])}>
            👪 Everyone
          </button>
          {adults.map((m) => (
            <button key={m.id} type="button" aria-pressed={who.includes(m.id)} className={chipClass(who.includes(m.id))} onClick={() => setWho(who.includes(m.id) ? who.filter((x) => x !== m.id) : [...who, m.id])}>
              {m.avatar} {m.display_name}
              {m.id === member.id ? ' (me)' : ''}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-stone-700">Repeats</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Repeats">
          {(['none', 'weekly', 'monthly', 'yearly'] as CalendarRepeat[]).map((r) => (
            <button key={r} type="button" aria-pressed={repeat === r} className={chipClass(repeat === r)} onClick={() => setRepeat(r)}>
              {r === 'none' ? 'Never' : r[0].toUpperCase() + r.slice(1)}
            </button>
          ))}
        </div>
      </div>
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
      <TextField label="Where (optional)" value={place} onChange={(e) => setPlace(e.target.value)} />
      <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <ErrorText error={save.error ?? remove.error} />
      <Button className="w-full" busy={save.isPending} disabled={!title.trim() || !date} onClick={() => save.mutate({ ...input(), id: event?.id }, { onSuccess: onClose })}>
        {event ? 'Save' : 'Add to calendar'}
      </Button>
      {event && (
        <Button variant="ghost" className="w-full text-rose-700" onClick={() => confirm(`Delete “${event.title}”${event.repeat !== 'none' ? ' (every time)' : ''}?`) && remove.mutate(event.id, { onSuccess: onClose })}>
          Delete
        </Button>
      )}
    </Sheet>
  )
}
