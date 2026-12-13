import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { ymd } from '../../core/notes/dates'
import { useFinishPendingSorts, useNotes } from '../../core/notes/hooks'
import { KINDS } from '../../core/notes/kinds'
import { searchByWords } from '../../lib/search'
import type { Note } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { NoteCard } from './NoteCard'
import { QuickNoteSheet } from './QuickNoteSheet'
import { ShoppingList } from './ShoppingList'
import { dayHeading } from './labels'

type Filter = 'all' | 'upcoming' | 'done' | Note['kind']

/** Searchable text of a note: its words, title, person, place, link and checklist. */
const searchText = (n: Note) => [n.text, n.title, n.person, n.place, n.url, ...n.checklist.map((c) => c.text)].filter(Boolean).join(' ')

/**
 * The Notes tab: every brain dump, sorted. Search finds anything (done
 * notes too). Filter chips narrow it down; "To buy" also shows the shared
 * shopping list.
 */
export function NotesScreen() {
  const { household, member } = useHousehold()
  const notes = useNotes(household.id)
  const members = useHouseholdMembers(household.id)
  useFinishPendingSorts(household.id, member.auth_user_id)
  const [params, setParams] = useSearchParams()
  const filter = (params.get('show') as Filter) || 'all'
  const setFilter = (f: Filter) => setParams(f === 'all' ? {} : { show: f }, { replace: true })
  const [query, setQuery] = useState('')
  const [writing, setWriting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const closeToast = useCallback(() => setMessage(null), [])

  const now = new Date()
  const today = ymd(now)
  const all = notes.data ?? []
  const open = all.filter((n) => !n.done_at)
  const upcoming = open
    .filter((n) => n.remind_on || n.event_on)
    .sort((a, b) => (a.remind_on ?? a.event_on ?? '').localeCompare(b.remind_on ?? b.event_on ?? ''))
  const dueCount = open.filter((n) => n.remind_on && n.remind_on <= today).length

  const chips: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: open.length },
    { key: 'upcoming', label: '🔔 Coming up', count: upcoming.length },
    ...KINDS.map((k) => ({ key: k.key as Filter, label: `${k.icon} ${k.plural}`, count: open.filter((n) => n.kind === k.key).length })),
    { key: 'done', label: '✓ Done', count: all.length - open.length },
  ]

  const searching = query.trim().length > 0
  let shown: Note[]
  if (searching) shown = searchByWords(query, all, searchText, 200)
  else if (filter === 'upcoming') shown = upcoming
  else if (filter === 'done') shown = all.filter((n) => n.done_at).sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''))
  else if (filter === 'all') shown = open
  else shown = open.filter((n) => n.kind === filter)

  // Group by the day they were written, except "Coming up" (already in date order).
  const groups: { heading: string | null; notes: Note[] }[] = []
  for (const n of shown) {
    const heading = filter === 'upcoming' && !searching ? null : dayHeading(n.created_at)
    const last = groups[groups.length - 1]
    if (last && last.heading === heading) last.notes.push(n)
    else groups.push({ heading, notes: [n] })
  }

  return (
    <>
      <div className="flex items-end justify-between pt-2">
        <div>
          <h1 className="text-2xl font-bold">Notes 🧠</h1>
          {notes.isSuccess && (
            <p className="text-sm text-stone-500">{dueCount ? `🔔 ${dueCount} due now` : open.length ? `${open.length} open` : 'Brain dump away'}</p>
          )}
        </div>
        <Button className="px-3 text-sm" onClick={() => setWriting(true)}>
          ✏️ New
        </Button>
      </div>

      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-stone-400" />
        <label htmlFor="note-search" className="sr-only">
          Search notes
        </label>
        <input
          id="note-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search all notes"
          className="block min-h-12 w-full rounded-2xl border border-stone-200 bg-white px-10 text-base placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery('')}
            className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-stone-400"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
      </div>

      {!searching && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Show">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={filter === c.key}
              onClick={() => setFilter(c.key)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap ring-1 ${
                filter === c.key ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-600 ring-stone-200'
              }`}
            >
              {c.label}
              {c.count > 0 && <span className={filter === c.key ? 'ml-1 text-brand-100' : 'ml-1 text-stone-400'}>{c.count}</span>}
            </button>
          ))}
        </div>
      )}

      <ErrorText error={notes.error} />

      {!searching && filter === 'buy' && <ShoppingList />}

      {/* On To buy, the shopping lists are the content; no "Nothing here" under them. */}
      {notes.isSuccess && shown.length === 0 && (searching || filter !== 'buy') && (
        <p className="py-8 text-center text-stone-500">
          <span className="block text-4xl" aria-hidden>
            {searching ? '🔍' : filter === 'done' ? '🌱' : '🧠'}
          </span>
          {searching ? `Nothing matches “${query.trim()}”.` : filter === 'all' ? 'Your head is clear! Tap New to jot something down.' : 'Nothing here.'}
        </p>
      )}

      {groups.map((g, i) => (
        <section key={`${g.heading}-${i}`} className="space-y-2">
          {g.heading && <h2 className="px-1 text-sm font-bold tracking-wide text-stone-500 uppercase">{g.heading}</h2>}
          <ul className="space-y-2">
            {g.notes.map((n) => (
              <NoteCard key={n.id} note={n} members={members.data ?? []} now={now} />
            ))}
          </ul>
        </section>
      ))}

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
