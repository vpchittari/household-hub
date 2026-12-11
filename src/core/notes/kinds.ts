import type { NoteKind, NoteVisibility } from '../../lib/database.types'

/**
 * The kinds of note, in the order the Notes tab shows them.
 * - visibility: who sees a new note of this kind unless you change it
 * - leadDays:   how many days before the event the banner starts
 *               (bread for Saturday's visit: Friday; a Christmas gift: Dec 11;
 *               a return due Feb 1: Jan 29; a package: the delivery day)
 */
export type KindInfo = {
  key: NoteKind
  label: string
  plural: string
  icon: string
  visibility: NoteVisibility
  leadDays: number
  /** What the tick says, e.g. "Got it" for a package. */
  doneLabel?: string
  /** What `place` means for this kind. */
  placeLabel?: string
}

export const KINDS: KindInfo[] = [
  { key: 'reminder', label: 'Reminder', plural: 'Reminders', icon: '⏰', visibility: 'me', leadDays: 0 },
  { key: 'todo', label: 'To do', plural: 'To do', icon: '✅', visibility: 'me', leadDays: 0 },
  { key: 'buy', label: 'To buy', plural: 'To buy', icon: '🛒', visibility: 'everyone', leadDays: 1 },
  { key: 'gift', label: 'Gift idea', plural: 'Gifts', icon: '🎁', visibility: 'me', leadDays: 14 },
  { key: 'money', label: 'Money', plural: 'Money', icon: '💸', visibility: 'me', leadDays: 0 },
  { key: 'packing', label: 'Packing', plural: 'Packing', icon: '🧳', visibility: 'me', leadDays: 1 },
  // Packages show on the delivery day; until then they're in "On the way".
  { key: 'package', label: 'Package', plural: 'Packages', icon: '📦', visibility: 'everyone', leadDays: 0, doneLabel: 'Got it', placeLabel: 'From' },
  { key: 'return', label: 'Return', plural: 'Returns', icon: '↩️', visibility: 'me', leadDays: 3, doneLabel: 'Returned', placeLabel: 'Drop off at' },
  { key: 'thought', label: 'Thought', plural: 'Thoughts', icon: '💭', visibility: 'me', leadDays: 0 },
]

export function kindOf(key: string) {
  return KINDS.find((k) => k.key === key) ?? KINDS[KINDS.length - 1]
}

export function isKind(key: unknown): key is NoteKind {
  return KINDS.some((k) => k.key === key)
}

/** What the sorting (on the phone or by Gemini) decides about a note. */
export type NoteSort = {
  title: string
  icon: string
  kind: NoteKind
  visibility: NoteVisibility
  event_on: string | null
  remind_on: string | null
  amount: number | null
  person: string | null
  /** A link for the note (always taken from the note itself, never made up). */
  url: string | null
  /** Where: a return's drop-off, or the store or carrier a package comes from. */
  place: string | null
  /** Things to put on the shared shopping list. */
  shopping: string[]
  /** Separate things to do, for a note with more than one. */
  todos: string[]
}
