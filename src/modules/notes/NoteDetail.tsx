import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { Camera, ChevronLeft } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import {
  aiSortingOn,
  useDeleteNote,
  useNotePhotoUrls,
  useNotes,
  useResortNote,
  useSetNotePhoto,
  useUpdateNote,
} from '../../core/notes/hooks'
import { KINDS, kindOf } from '../../core/notes/kinds'
import { safeUrl } from '../../core/notes/links'
import type { Note, NoteKind, NoteVisibility } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { PhotoPicker } from '../../ui/PhotoPicker'
import { SelectField } from '../../ui/SelectField'
import { TextField } from '../../ui/TextField'
import { Checklist, KIND_TINT, NoteFacts } from './NoteCard'
import { snoozeOptions } from './labels'
import { LinkedText, NoteLink } from './Links'

/** /notes/:noteId: one note, with tick, snooze, checklist, photo and editing. */
export function NoteDetailScreen() {
  const { noteId } = useParams()
  const { household } = useHousehold()
  const notes = useNotes(household.id)
  if (notes.isPending) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const note = notes.data?.find((n) => n.id === noteId)
  if (!note) {
    return (
      <Card title="Note not found">
        <p className="mb-2 text-sm text-stone-600">It may have been deleted, or it's someone's private note.</p>
        <Link to="/notes" className="font-semibold text-brand-700 underline">
          Back to notes
        </Link>
      </Card>
    )
  }
  return <NoteDetail key={note.id} note={note} />
}

function NoteDetail({ note }: { note: Note }) {
  const { household, member } = useHousehold()
  const members = useHouseholdMembers(household.id)
  const navigate = useNavigate()
  const update = useUpdateNote(household.id)
  const resort = useResortNote(household.id)
  const setPhoto = useSetNotePhoto(household.id, member.auth_user_id ?? '')
  const remove = useDeleteNote(household.id)
  const photos = useNotePhotoUrls([note.photo_path])
  const [editing, setEditing] = useState(false)
  const [step, setStep] = useState('')

  const now = new Date()
  const done = !!note.done_at
  const author = members.data?.find((m) => m.auth_user_id === note.author_id)
  const doneBy = members.data?.find((m) => m.id === note.done_by)
  const change = (patch: Parameters<typeof update.mutate>[0]['patch']) => update.mutate({ id: note.id, patch })

  return (
    <>
      <Link to="/notes" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Notes
      </Link>

      <div className="flex items-start gap-3">
        <span aria-hidden className={`flex size-14 shrink-0 items-center justify-center rounded-2xl text-3xl ${KIND_TINT[note.kind]}`}>
          {note.icon || kindOf(note.kind).icon}
        </span>
        <div className="min-w-0">
          <p className="text-sm text-stone-500">{kindOf(note.kind).label}</p>
          <h1 className={`text-xl leading-tight font-bold ${done ? 'text-stone-400 line-through' : ''}`}>{note.title || note.text}</h1>
          <NoteFacts note={note} members={members.data ?? []} now={now} />
        </div>
      </div>

      <Card>
        <p className="whitespace-pre-line break-words">
          <LinkedText text={note.text} />
        </p>
        <p className="mt-2 text-xs text-stone-400">
          Written {format(new Date(note.created_at), "EEE MMM d 'at' h:mm a")}
          {author && author.id !== member.id ? ` by ${author.display_name}` : ''}
          {note.sorted_by === 'ai' ? ' · sorted by Gemini ✨' : note.sorted_by === 'pending' ? ' · sorting…' : ''}
        </p>
        {note.checklist.length > 0 && (
          <div className="mt-3 border-t border-stone-100 pt-3">
            <Checklist note={note} />
          </div>
        )}
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!step.trim()) return
            change({ checklist: [...note.checklist, { text: step.trim(), done: false }] })
            setStep('')
          }}
        >
          <label htmlFor="add-step" className="sr-only">
            Add a step
          </label>
          <input
            id="add-step"
            value={step}
            onChange={(e) => setStep(e.target.value)}
            placeholder="+ Add a step"
            className="block min-h-10 w-full rounded-xl bg-stone-50 px-3 text-base placeholder:text-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </form>
      </Card>

      {note.photo_path && photos.data?.[note.photo_path] && (
        <img src={photos.data[note.photo_path]} alt="" className="w-full rounded-3xl object-cover shadow-soft" />
      )}

      {note.url && <NoteLink note={note} size="button" />}

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant={done ? 'secondary' : 'primary'}
          onClick={() => change(done ? { done_at: null, done_by: null } : { done_at: new Date().toISOString(), done_by: member.id })}
        >
          {done ? 'Not done after all' : `✓ ${kindOf(note.kind).doneLabel ?? 'Done'}`}
        </Button>
        <PhotoPicker
          label={note.photo_path ? 'Retake photo' : 'Add photo'}
          onPick={(photo) => setPhoto.mutate({ note, photo })}
          className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl bg-white px-4 font-semibold text-stone-900 ring-1 ring-stone-300"
        >
          <Camera aria-hidden className="size-4" /> {note.photo_path ? 'Retake' : 'Photo'}
        </PhotoPicker>
      </div>
      {done && doneBy && <p className="text-center text-sm text-emerald-700">Done by {doneBy.id === member.id ? 'you' : doneBy.display_name} 🎉</p>}

      {!done && note.remind_on && (
        <div>
          <p className="mb-1 px-1 text-sm font-medium text-stone-600">💤 Snooze the banner to…</p>
          <div className="flex flex-wrap gap-2">
            {snoozeOptions(now).map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => change({ remind_on: o.date })}
                className="min-h-10 rounded-full bg-white px-3 text-sm font-semibold text-stone-700 ring-1 ring-stone-200"
              >
                {o.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => change({ remind_on: null })}
              className="min-h-10 rounded-full bg-white px-3 text-sm font-semibold text-stone-500 ring-1 ring-stone-200"
            >
              No banner
            </button>
          </div>
        </div>
      )}

      {editing ? (
        <EditNote note={note} isAuthor={note.author_id === member.auth_user_id} onDone={() => setEditing(false)} />
      ) : (
        <div className="flex flex-col gap-1">
          <Button variant="ghost" onClick={() => setEditing(true)}>
            Edit kind, who, dates, link…
          </Button>
          {aiSortingOn() && (
            <Button variant="ghost" busy={resort.isPending} onClick={() => resort.mutate(note)}>
              ✨ Sort again with Gemini
            </Button>
          )}
        </div>
      )}
      <ErrorText error={update.error ?? resort.error ?? setPhoto.error ?? photos.error} />

      <Button
        variant="ghost"
        className="w-full text-rose-700 hover:bg-rose-50"
        busy={remove.isPending}
        onClick={() => confirm('Delete this note for good?') && remove.mutate(note, { onSuccess: () => navigate('/notes') })}
      >
        Delete note
      </Button>
      <ErrorText error={remove.error} />
    </>
  )
}

function EditNote({ note, isAuthor, onDone }: { note: Note; isAuthor: boolean; onDone: () => void }) {
  const { household } = useHousehold()
  const update = useUpdateNote(household.id)
  const [text, setText] = useState(note.text)
  const [title, setTitle] = useState(note.title ?? '')
  const [kind, setKind] = useState<NoteKind>(note.kind)
  const [visibility, setVisibility] = useState<NoteVisibility>(note.visibility)
  const [remindOn, setRemindOn] = useState(note.remind_on ?? '')
  const [eventOn, setEventOn] = useState(note.event_on ?? '')
  const [amount, setAmount] = useState(note.amount?.toString() ?? '')
  const [person, setPerson] = useState(note.person ?? '')
  const [url, setUrl] = useState(note.url ?? '')
  const [place, setPlace] = useState(note.place ?? '')
  const badUrl = url.trim() !== '' && !safeUrl(url)
  const placeLabel = kindOf(kind).placeLabel ?? 'Where'

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (badUrl) return
    update.mutate(
      {
        id: note.id,
        patch: {
          text: text.trim(),
          title: title.trim() || null,
          kind,
          visibility: kind === 'gift' ? 'me' : visibility,
          remind_on: remindOn || null,
          event_on: eventOn || null,
          amount: amount ? Math.max(0, Number(amount)) : null,
          person: person.trim() || null,
          url: safeUrl(url),
          place: place.trim() || null,
          sorted_by: 'you',
        },
      },
      { onSuccess: onDone },
    )
  }

  return (
    <Card title="Edit note">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="note-text" className="mb-1 block text-sm font-medium text-stone-700">
            Note
          </label>
          <textarea
            id="note-text"
            rows={3}
            maxLength={2000}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="block w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>
        <TextField label="Short title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
        <SelectField
          label="Kind"
          options={KINDS.map((k) => ({ value: k.key, label: `${k.icon} ${k.label}` }))}
          value={kind}
          onChange={(e) => setKind(e.target.value as NoteKind)}
        />
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-stone-700">Who sees it</legend>
          <div className="flex gap-2">
            {(['me', 'everyone'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={visibility === v}
                disabled={!isAuthor || kind === 'gift'}
                onClick={() => setVisibility(v)}
                className={`min-h-10 flex-1 rounded-full text-sm font-semibold ring-1 disabled:opacity-50 ${
                  visibility === v ? 'bg-brand-50 text-brand-800 ring-brand-600' : 'bg-white text-stone-600 ring-stone-200'
                }`}
              >
                {v === 'me' ? '🔒 Just me' : '👥 Everyone'}
              </button>
            ))}
          </div>
          {!isAuthor && <p className="mt-1 text-xs text-stone-500">Only the person who wrote it can make it private.</p>}
          {kind === 'gift' && <p className="mt-1 text-xs text-stone-500">Gift ideas are always just for you.</p>}
        </fieldset>
        <div className="grid grid-cols-2 gap-2">
          <TextField label="🔔 Banner from" type="date" value={remindOn} onChange={(e) => setRemindOn(e.target.value)} />
          <TextField
            label={kind === 'package' ? '🚚 Arrives on' : kind === 'return' ? '⏳ Return by' : '📅 Happens on'}
            type="date"
            value={eventOn}
            onChange={(e) => {
              setEventOn(e.target.value)
              // A package's banner is its delivery day.
              if (kind === 'package') setRemindOn(e.target.value)
            }}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <TextField label="💵 Amount ($)" type="number" inputMode="decimal" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <TextField label="👤 Person" value={person} onChange={(e) => setPerson(e.target.value)} maxLength={60} />
        </div>
        <TextField
          label={kind === 'package' ? '🔗 Tracking link' : '🔗 Link'}
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          placeholder="https://…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          maxLength={2000}
        />
        {badUrl && <p className="-mt-2 text-sm text-rose-700">That doesn't look like a web link.</p>}
        <TextField label={`📍 ${placeLabel}`} value={place} onChange={(e) => setPlace(e.target.value)} maxLength={60} />
        <div className="flex gap-2">
          <Button type="button" variant="secondary" className="flex-1" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" busy={update.isPending} disabled={!text.trim() || badUrl}>
            Save
          </Button>
        </div>
        <ErrorText error={update.error} />
      </form>
    </Card>
  )
}
