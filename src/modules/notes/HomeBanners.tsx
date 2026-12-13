import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { ymd } from '../../core/notes/dates'
import { useFinishPendingSorts, useNotes, useShopping, useToggleBought, useUpdateNote } from '../../core/notes/hooks'
import { kindOf } from '../../core/notes/kinds'
import type { Note, ShoppingItem } from '../../lib/database.types'
import { Toast } from '../../ui/Toast'
import { describeDay, snoozeOptions } from './labels'
import { QuickNoteSheet } from './QuickNoteSheet'
import { NoteLink } from './Links'

const MAX_BANNERS = 3

/**
 * Top of Home: the big "Quick note" button, then a banner for each note
 * whose reminder date has come (yours and shared ones), then the "Get soon"
 * shopping list (tick things off right here).
 */
export default function NotesHomeBanners() {
  const { household, member } = useHousehold()
  const notes = useNotes(household.id)
  const shopping = useShopping(household.id)
  const members = useHouseholdMembers(household.id)
  useFinishPendingSorts(household.id, member.auth_user_id)
  const [writing, setWriting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const closeToast = useCallback(() => setMessage(null), [])

  const today = ymd(new Date())
  const due = (notes.data ?? [])
    .filter((n) => !n.done_at && n.remind_on && n.remind_on <= today)
    // Deliveries happen on one day, so they come first; then the longest waiting.
    .sort((a, b) => Number(b.kind === 'package') - Number(a.kind === 'package') || (a.remind_on ?? '').localeCompare(b.remind_on ?? ''))
  // Only the "Get soon" list is shown on Home; groceries and the wishlist live in Notes → To buy.
  const getSoon = (shopping.data ?? []).filter((i) => !i.bought_at && i.list === 'urgent')
  // Packages not due yet (no delivery day, or a later one). Due ones get their own banner.
  const onTheWay = (notes.data ?? [])
    .filter((n) => n.kind === 'package' && !n.done_at && !(n.remind_on && n.remind_on <= today))
    .sort((a, b) => (a.event_on ?? '9999').localeCompare(b.event_on ?? '9999'))

  return (
    <>
      <button
        type="button"
        onClick={() => setWriting(true)}
        className="flex w-full items-center gap-3 rounded-3xl bg-white p-4 text-left shadow-soft ring-1 ring-stone-900/5 transition-transform active:scale-[0.98]"
      >
        <span aria-hidden className="flex size-11 items-center justify-center rounded-2xl bg-violet-100 text-2xl">
          ✏️
        </span>
        <span>
          <span className="block font-bold">Quick note</span>
          <span className="block text-sm text-stone-500">Brain dump anything. I'll sort it.</span>
        </span>
      </button>

      {due.length > 0 && (
        <section aria-label="Reminders" className="space-y-2">
          {due.slice(0, MAX_BANNERS).map((n) => (
            <Banner key={n.id} note={n} fromName={members.data?.find((m) => m.auth_user_id === n.author_id && m.id !== member.id)?.display_name} />
          ))}
          {due.length > MAX_BANNERS && (
            <Link to="/notes?show=upcoming" className="block px-1 text-sm font-semibold text-brand-700 underline">
              +{due.length - MAX_BANNERS} more reminders
            </Link>
          )}
        </section>
      )}

      {getSoon.length > 0 && <GetSoonBanner items={getSoon} />}

      {onTheWay.length > 0 && (
        <Link
          to="/notes?show=package"
          className="flex items-center gap-3 rounded-3xl bg-orange-50 px-4 py-3 ring-1 ring-orange-200 transition-transform active:scale-[0.98]"
        >
          <span aria-hidden className="text-2xl">
            📦
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-orange-950">On the way · {onTheWay.length}</span>
            <span className="block truncate text-sm text-orange-900">
              {onTheWay.map((n) => `${n.title || n.text}${n.event_on ? ` (${describeDay(n.event_on)})` : ''}`).join(', ')}
            </span>
          </span>
        </Link>
      )}

      {writing && (
        <QuickNoteSheet
          onClose={() => setWriting(false)}
          onSaved={(m) => {
            setWriting(false)
            setMessage(m)
          }}
        />
      )}
      {message && <Toast message={message} onClose={closeToast} duration={3000} />}
    </>
  )
}

/** "today", "yesterday", "Friday", "Mon Dec 7": a day, for the middle of a sentence. */
function inSentence(date: string) {
  const d = describeDay(date)
  return ['Today', 'Tomorrow', 'Yesterday'].includes(d) ? d.toLowerCase() : d
}

/** One due reminder: tick it off, or snooze it. */
function Banner({ note, fromName }: { note: Note; fromName?: string }) {
  const { household, member } = useHousehold()
  const update = useUpdateNote(household.id)
  const [snoozing, setSnoozing] = useState(false)
  const today = ymd(new Date())
  const overdue = note.remind_on && note.remind_on < today
  const kind = kindOf(note.kind)
  const doneLabel = kind.doneLabel ?? 'Done'
  let when = ''
  if (note.kind === 'package') {
    const day = note.event_on ?? note.remind_on
    when = day && day < today ? ` · 🚚 was due ${inSentence(day)}` : ' · 🚚 arriving today'
  } else if (note.kind === 'return' && note.event_on) {
    when = ` · ⏳ due ${inSentence(note.event_on)}`
  } else {
    when = `${overdue && note.remind_on ? ` · since ${inSentence(note.remind_on)}` : ''}${note.event_on ? ` · 📅 ${describeDay(note.event_on)}` : ''}`
  }

  return (
    <div role="status" className="rounded-3xl bg-amber-50 p-3 ring-1 ring-amber-200">
      <div className="flex items-center gap-3">
        <Link to={`/notes/${note.id}`} className="flex min-w-0 flex-1 items-center gap-3">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl">
            {note.icon || kindOf(note.kind).icon}
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-amber-950">{note.title || note.text}</span>
            <span className="block text-xs text-amber-800">
              {note.visibility === 'everyone' ? '👥 For everyone' : '🔒 Just you'}
              {fromName ? ` · from ${fromName}` : ''}
              {when}
              {note.place ? ` · 📍 ${note.place}` : ''}
            </span>
          </span>
        </Link>
        <button
          type="button"
          aria-label="Snooze"
          aria-expanded={snoozing}
          onClick={() => setSnoozing((s) => !s)}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-lg"
        >
          💤
        </button>
        <button
          type="button"
          aria-label={`${doneLabel}: ${note.title || note.text}`}
          onClick={() => update.mutate({ id: note.id, patch: { done_at: new Date().toISOString(), done_by: member.id } })}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white active:scale-90"
        >
          <Check aria-hidden className="size-5" strokeWidth={3} />
        </button>
      </div>
      {note.url && (
        <div className="mt-2 pl-13">
          <NoteLink note={note} />
        </div>
      )}
      {snoozing && (
        <div className="mt-2 flex flex-wrap gap-2 pl-13">
          {snoozeOptions().map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => update.mutate({ id: note.id, patch: { remind_on: o.date } })}
              className="min-h-9 rounded-full bg-white px-3 text-sm font-semibold text-amber-900 ring-1 ring-amber-200"
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const MAX_GET_SOON = 5

/** Home: things on the "Get soon" list. Tick one off when you've got it. */
function GetSoonBanner({ items }: { items: ShoppingItem[] }) {
  const { household, member } = useHousehold()
  const toggle = useToggleBought(household.id)
  return (
    <section aria-label="Get soon" className="rounded-3xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
      <Link to="/notes?show=buy&list=urgent" className="flex items-center gap-2">
        <span aria-hidden className="text-xl">
          ⚡
        </span>
        <span className="flex-1 text-sm font-bold text-amber-950">Get soon · {items.length}</span>
        <span className="text-sm font-semibold text-amber-800">All lists ›</span>
      </Link>
      <ul className="mt-1">
        {items.slice(0, MAX_GET_SOON).map((item) => (
          <li key={item.id}>
            <label className="flex min-h-10 items-center gap-3">
              <input
                type="checkbox"
                checked={false}
                onChange={() => toggle.mutate({ item, memberId: member.id })}
                aria-label={`Got ${item.name}`}
                className="size-5 shrink-0 accent-amber-700"
              />
              <span className="truncate font-medium text-amber-950">{item.name}</span>
            </label>
          </li>
        ))}
      </ul>
      {items.length > MAX_GET_SOON && <p className="text-sm text-amber-800">+{items.length - MAX_GET_SOON} more</p>}
    </section>
  )
}
