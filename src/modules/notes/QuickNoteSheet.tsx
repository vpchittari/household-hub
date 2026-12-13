import { useEffect, useMemo, useState } from 'react'
import { Camera, X } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { aiSortingOn, useCreateNote } from '../../core/notes/hooks'
import { KINDS, kindOf } from '../../core/notes/kinds'
import { guessShoppingList, listOf } from '../../core/notes/shopping'
import { linkLabel } from '../../core/notes/links'
import { sortWithRules } from '../../core/notes/rules'
import type { NoteKind, NoteVisibility } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { ErrorText } from '../../ui/ErrorText'
import { PhotoPicker } from '../../ui/PhotoPicker'
import { describeDay, whenOptions } from './labels'

const EXAMPLES = [
  'Out of tissues',
  'Closet lightbulb is out',
  'Friend owes me $20',
  'Pack toothbrush for the trip',
  'He likes this, for Christmas',
  'Return water bottle at Whole Foods by Feb 1',
  'Paste a tracking number or link',
]

type Chosen = { kind?: NoteKind; visibility?: NoteVisibility; remind_on?: string | null }

/**
 * The quick-note box: type (or dictate), save. While you type, chips show
 * how the note will be sorted; tap one to change it. Drops down from the top
 * so the iPhone keyboard never covers it.
 */
export function QuickNoteSheet({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void }) {
  const { household, member } = useHousehold()
  const create = useCreateNote(household.id, member.auth_user_id ?? '')
  const [text, setText] = useState('')
  const [chosen, setChosen] = useState<Chosen>({})
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [pickingDate, setPickingDate] = useState(false)
  const placeholder = useMemo(() => `e.g. ${EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]}`, [])
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => () => void (photoUrl && URL.revokeObjectURL(photoUrl)), [photoUrl])

  // Close with Escape (handy on a computer).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const now = new Date()
  const guess = sortWithRules(text || ' ', now)
  const kind = chosen.kind ?? guess.kind
  const visibility: NoteVisibility = kind === 'gift' ? 'me' : (chosen.visibility ?? (chosen.kind ? kindOf(kind).visibility : guess.visibility))
  const remindOn = 'remind_on' in chosen ? (chosen.remind_on ?? null) : guess.remind_on
  const aiWillSort = aiSortingOn() && Object.keys(chosen).length === 0

  function save() {
    if (!text.trim()) return
    const picked = Object.keys(chosen).length ? { ...chosen, kind, visibility, remind_on: remindOn } : undefined
    create.mutate(
      { text, photo: photo ?? undefined, chosen: picked },
      { onSuccess: () => onSaved(aiWillSort ? 'Saved ✨ Sorting it…' : 'Saved ✨') },
    )
  }

  const chip = 'inline-flex min-h-9 items-center gap-1 rounded-full bg-stone-100 px-3 text-sm font-semibold text-stone-700'
  // For a package, the banner day is the delivery day.
  const bell = kind === 'package' ? '🚚' : '🔔'
  const whenValue = remindOn ? (whenOptions(now).find((o) => o.date === remindOn)?.date ?? remindOn) : ''

  return (
    <div className="fixed inset-0 z-30 bg-stone-900/30 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick note"
        onClick={(e) => e.stopPropagation()}
        className="mx-auto max-w-md rounded-b-3xl bg-white px-4 pb-4 shadow-xl"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)' }}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-bold">Quick note ✏️</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex size-10 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100">
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <label htmlFor="quick-note" className="sr-only">
          Note
        </label>
        <textarea
          id="quick-note"
          autoFocus
          rows={4}
          maxLength={2000}
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && save()}
          className="block w-full resize-none rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-base placeholder:text-stone-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
        />

        {/* How it'll be sorted. Each chip can be changed. */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="relative">
            <span className="sr-only">Kind</span>
            <select
              value={kind}
              onChange={(e) => setChosen((c) => ({ ...c, kind: e.target.value as NoteKind }))}
              className={`${chip} appearance-none pr-3`}
            >
              {KINDS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.icon} {k.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={kind === 'gift'}
            aria-label={visibility === 'everyone' ? 'Shared with everyone. Tap for just me.' : 'Just me. Tap to share with everyone.'}
            onClick={() => setChosen((c) => ({ ...c, visibility: visibility === 'everyone' ? 'me' : 'everyone' }))}
            className={chip}
          >
            {visibility === 'everyone' ? '👥 Everyone' : '🔒 Just me'}
          </button>

          {pickingDate ? (
            <input
              type="date"
              aria-label={kind === 'package' ? 'Delivery day' : 'Banner from'}
              autoFocus
              value={remindOn ?? ''}
              onChange={(e) => setChosen((c) => ({ ...c, remind_on: e.target.value || null }))}
              className="min-h-9 rounded-full bg-stone-100 px-3 text-base"
            />
          ) : (
            <label>
              <span className="sr-only">Banner</span>
              <select
                value={whenValue}
                onChange={(e) => {
                  if (e.target.value === 'pick') return setPickingDate(true)
                  setChosen((c) => ({ ...c, remind_on: e.target.value || null }))
                }}
                className={`${chip} appearance-none`}
              >
                {remindOn && !whenOptions(now).some((o) => o.date === remindOn) && (
                  <option value={remindOn}>
                    {bell} {describeDay(remindOn, now)}
                  </option>
                )}
                {whenOptions(now).map((o) => (
                  <option key={o.label} value={o.date ?? ''}>
                    {o.date ? `${bell} ${o.label}` : kind === 'package' ? '🚚 Delivery day?' : '🔕 No banner'}
                  </option>
                ))}
                <option value="pick">📅 Pick a date…</option>
              </select>
            </label>
          )}

          <PhotoPicker label={photo ? 'Change photo' : 'Add photo'} onPick={setPhoto} className={`${chip} overflow-hidden ${photoUrl ? 'p-0' : ''}`}>
            {photoUrl ? <img src={photoUrl} alt="" className="size-9 object-cover" /> : <Camera aria-hidden className="size-4" />}
          </PhotoPicker>
        </div>

        {guess.shopping.length > 0 && visibility === 'everyone' && !aiWillSort && (
          <p className="mt-2 text-sm text-stone-500">
            {listOf(guessShoppingList(text)).icon} Adds {guess.shopping.join(', ')} to {listOf(guessShoppingList(text)).label}
            {guessShoppingList(text) === 'urgent' ? ' (shown on Home)' : ''}
          </p>
        )}
        {guess.url && (
          <p className="mt-2 truncate text-sm text-stone-500">
            {kind === 'package' ? '📦 Tracking' : '🔗 Link'}: {linkLabel(guess.url)}
          </p>
        )}
        {aiWillSort && text.trim() && <p className="mt-2 text-xs text-stone-400">✨ Gemini will tidy this up after you save.</p>}
        {kind === 'gift' && <p className="mt-2 text-xs text-stone-500">🤫 Gift ideas are always just for you.</p>}

        <Button className="mt-3 w-full" disabled={!text.trim()} busy={create.isPending} onClick={save}>
          Save note
        </Button>
        <ErrorText error={create.error} />
      </div>
    </div>
  )
}
