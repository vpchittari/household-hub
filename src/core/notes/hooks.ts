import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { supabase } from '../../lib/supabase'
import type { ChecklistItem, Note, ShoppingItem, ShoppingListKey } from '../../lib/database.types'
import { guessShoppingList, itemKey } from './shopping'
import { useSignedPhotoUrls } from '../../lib/photos'
import { ymd } from './dates'
import type { NoteSort } from './kinds'
import { normalizeSort } from './normalize'
import { sortWithRules } from './rules'

/**
 * Data access for notes and the shopping list.
 *
 * Saving a note is instant: the phone's own sorting (rules.ts) is saved
 * straight away. If AI sorting is on, the note is marked 'pending' and Gemini
 * (the sort-note function) refines it a moment later in the background. If
 * the app is closed before that finishes, it's retried next time notes load.
 */

export const noteKeys = {
  notes: (householdId: string) => ['notes', householdId] as const,
  shopping: (householdId: string) => ['shopping', householdId] as const,
  shoppingHistory: (householdId: string) => ['shopping', householdId, 'history'] as const,
}

export const NOTE_PHOTO_BUCKET = 'note-photos'

// ---------------------------------------------------------------------------
// AI sorting switch (per phone)
// ---------------------------------------------------------------------------
const AI_KEY = 'notes.ai-sorting'
export const aiSortingOn = () => localStorage.getItem(AI_KEY) !== 'off'
export const setAiSorting = (on: boolean) => localStorage.setItem(AI_KEY, on ? 'on' : 'off')

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------
/** Every note you can see (shared ones, and your own private ones), newest first. */
export function useNotes(householdId: string) {
  return useQuery({
    queryKey: noteKeys.notes(householdId),
    queryFn: async (): Promise<Note[]> => {
      const { data, error } = await supabase
        .from('notes')
        .select('*')
        .eq('household_id', householdId)
        .order('created_at', { ascending: false })
        .limit(2000)
      if (error) throw error
      return data
    },
  })
}

/** The shopping list: everything still to buy, plus what was bought in the last week. */
export function useShopping(householdId: string) {
  return useQuery({
    queryKey: noteKeys.shopping(householdId),
    queryFn: async (): Promise<ShoppingItem[]> => {
      const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString()
      const { data, error } = await supabase
        .from('shopping_items')
        .select('*')
        .eq('household_id', householdId)
        .or(`bought_at.is.null,bought_at.gt.${weekAgo}`)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

/** What was bought in the last two months, for "bought before" suggestions on Going shopping. */
export function useShoppingHistory(householdId: string) {
  return useQuery({
    queryKey: noteKeys.shoppingHistory(householdId),
    queryFn: async (): Promise<Pick<ShoppingItem, 'name' | 'bought_at'>[]> => {
      const since = new Date(Date.now() - 60 * 864e5).toISOString()
      const { data, error } = await supabase
        .from('shopping_items')
        .select('name, bought_at')
        .eq('household_id', householdId)
        .gt('bought_at', since)
        .order('bought_at', { ascending: false })
        .limit(400)
      if (error) throw error
      return data
    },
  })
}

export function useNotePhotoUrls(paths: (string | null)[]) {
  return useSignedPhotoUrls(NOTE_PHOTO_BUCKET, paths)
}

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------
/** Ask Gemini (through the sort-note function), then check its answer. */
export async function sortWithAI(text: string, now = new Date()): Promise<NoteSort> {
  const { data, error } = await supabase.functions.invoke('sort-note', {
    body: { text, today: ymd(now), weekday: format(now, 'EEEE') },
  })
  if (error) throw error
  return normalizeSort(data?.sort, text, now)
}

/** The note's fields for a sorting result. One action needs no checklist; buys on the shared list aren't repeated in it. */
export function fieldsFor(sort: NoteSort) {
  const todos = sort.shopping.length ? sort.todos.filter((t) => !/^buy\b/i.test(t)) : sort.todos
  const checklist: ChecklistItem[] = todos.length >= 2 || (todos.length === 1 && sort.shopping.length) ? todos.map((text) => ({ text, done: false })) : []
  return {
    title: sort.title,
    icon: sort.icon,
    kind: sort.kind,
    visibility: sort.visibility,
    event_on: sort.event_on,
    remind_on: sort.remind_on,
    amount: sort.amount,
    person: sort.person,
    url: sort.url,
    place: sort.place,
    checklist,
  }
}

/**
 * Put things on one of the shopping lists, skipping ones already on a list.
 * Something already on the list that's now needed urgently moves to "Get soon".
 */
export async function addToShoppingList(householdId: string, names: string[], noteId: string | null, list: ShoppingListKey = 'grocery') {
  if (!names.length) return
  const { data: open, error } = await supabase.from('shopping_items').select('id, name, list').eq('household_id', householdId).is('bought_at', null)
  if (error) throw error
  const have = new Map((open ?? []).map((i) => [itemKey(i.name), i]))
  const fresh: string[] = []
  const toUrgent: string[] = []
  for (const name of new Set(names.map((n) => n.trim()))) {
    if (!name) continue
    const already = have.get(itemKey(name))
    if (!already) {
      fresh.push(name)
      have.set(itemKey(name), { id: '', name, list })
    } else if (list === 'urgent' && already.list !== 'urgent' && already.id) toUrgent.push(already.id)
  }
  if (fresh.length) {
    const { error: insertError } = await supabase
      .from('shopping_items')
      .insert(fresh.map((name) => ({ household_id: householdId, name, note_id: noteId, list })))
    if (insertError) throw insertError
  }
  if (toUrgent.length) {
    const { error: moveError } = await supabase.from('shopping_items').update({ list: 'urgent' }).in('id', toUrgent)
    if (moveError) throw moveError
  }
}

const inFlight = new Set<string>()

/**
 * Let Gemini sort a pending note. Only replaces the quick guess if nobody
 * changed the note in the meantime. If Gemini can't be reached, the quick
 * guess becomes final.
 */
async function finishSorting(queryClient: QueryClient, householdId: string, note: Pick<Note, 'id' | 'text' | 'created_at'>) {
  if (inFlight.has(note.id)) return
  inFlight.add(note.id)
  try {
    const now = new Date()
    let sort: NoteSort
    let sortedBy: 'ai' | 'rules' = 'ai'
    try {
      sort = await sortWithAI(note.text, now)
    } catch {
      sort = sortWithRules(note.text, new Date(note.created_at))
      sortedBy = 'rules'
    }
    const { data, error } = await supabase
      .from('notes')
      .update({ ...fieldsFor(sort), sorted_by: sortedBy })
      .eq('id', note.id)
      .eq('sorted_by', 'pending')
      .select('id')
    if (error) throw error
    if (data?.length && sort.visibility === 'everyone') await addToShoppingList(householdId, sort.shopping, note.id, guessShoppingList(note.text))
  } finally {
    inFlight.delete(note.id)
    queryClient.invalidateQueries({ queryKey: noteKeys.notes(householdId) })
    queryClient.invalidateQueries({ queryKey: noteKeys.shopping(householdId) })
  }
}

/** Retry sorting for your own notes left pending (e.g. the app was closed right after saving). */
export function useFinishPendingSorts(householdId: string, authUserId: string | null) {
  const queryClient = useQueryClient()
  const notes = useNotes(householdId)
  useEffect(() => {
    for (const n of notes.data ?? []) {
      if (n.sorted_by === 'pending' && n.author_id === authUserId) void finishSorting(queryClient, householdId, n)
    }
  }, [notes.data, authUserId, householdId, queryClient])
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------
async function uploadNotePhoto(householdId: string, authUserId: string, noteId: string, photo: Blob) {
  const path = `${householdId}/${authUserId}/${noteId}/${Date.now()}.jpg`
  const { error } = await supabase.storage.from(NOTE_PHOTO_BUCKET).upload(path, photo, { contentType: 'image/jpeg' })
  if (error) throw error
  return path
}

export type NewNote = {
  text: string
  photo?: Blob
  /** Anything you set yourself on the chips; then no AI sorting for this note. */
  chosen?: Partial<Pick<NoteSort, 'kind' | 'visibility' | 'remind_on'>>
}

/** Save a brain dump straight away; sorting finishes in the background. */
export function useCreateNote(householdId: string, authUserId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ text, photo, chosen }: NewNote) => {
      const now = new Date()
      const guess = sortWithRules(text, now)
      const sort = { ...guess, ...chosen }
      if (sort.kind === 'gift') sort.visibility = 'me'
      if (sort.visibility === 'me') sort.shopping = []
      // For a package, the day you pick for its banner is the delivery day.
      if (sort.kind === 'package' && chosen && 'remind_on' in chosen) sort.event_on = sort.remind_on
      const chosenByYou = !!chosen && Object.keys(chosen).length > 0
      const sortedBy = chosenByYou ? 'you' : aiSortingOn() ? 'pending' : 'rules'

      const id = crypto.randomUUID()
      const photo_path = photo ? await uploadNotePhoto(householdId, authUserId, id, photo) : null
      const row = { id, household_id: householdId, text: text.trim(), photo_path, sorted_by: sortedBy, ...fieldsFor(sort) } as const
      const { error } = await supabase.from('notes').insert(row)
      if (error) throw error
      if (sortedBy !== 'pending' && sort.visibility === 'everyone') await addToShoppingList(householdId, sort.shopping, id, guessShoppingList(text))
      return { id, text: row.text, created_at: now.toISOString(), pending: sortedBy === 'pending' }
    },
    onSuccess: (note) => {
      if (note.pending) void finishSorting(queryClient, householdId, note)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: noteKeys.notes(householdId) })
      queryClient.invalidateQueries({ queryKey: noteKeys.shopping(householdId) })
    },
  })
}

type NotePatch = Partial<Pick<Note, 'text' | 'title' | 'icon' | 'kind' | 'visibility' | 'remind_on' | 'event_on' | 'amount' | 'person' | 'url' | 'place' | 'checklist' | 'done_at' | 'done_by' | 'sorted_by'>>

/** Change a note. The screen updates straight away; if saving fails it goes back. */
export function useUpdateNote(householdId: string) {
  const queryClient = useQueryClient()
  const key = noteKeys.notes(householdId)
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: NotePatch }) => {
      const { error } = await supabase.from('notes').update(patch).eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<Note[]>(key)
      queryClient.setQueryData<Note[]>(key, (notes) => notes?.map((n) => (n.id === id ? { ...n, ...patch } : n)))
      return { before }
    },
    onError: (_e, _v, context) => queryClient.setQueryData(key, context?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

/** Sort an existing note again with Gemini (from the note's page). */
export function useResortNote(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (note: Note) => {
      const sort = await sortWithAI(note.text)
      const { error } = await supabase.from('notes').update({ ...fieldsFor(sort), sorted_by: 'ai' }).eq('id', note.id)
      if (error) throw error
      if (sort.visibility === 'everyone') await addToShoppingList(householdId, sort.shopping, note.id, guessShoppingList(note.text))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: noteKeys.notes(householdId) })
      queryClient.invalidateQueries({ queryKey: noteKeys.shopping(householdId) })
    },
  })
}

/** Add or replace a note's photo (your own notes). */
export function useSetNotePhoto(householdId: string, authUserId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ note, photo }: { note: Note; photo: Blob }) => {
      const photo_path = await uploadNotePhoto(householdId, authUserId, note.id, photo)
      const { error } = await supabase.from('notes').update({ photo_path }).eq('id', note.id)
      if (error) throw error
      if (note.photo_path) await supabase.storage.from(NOTE_PHOTO_BUCKET).remove([note.photo_path])
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: noteKeys.notes(householdId) }),
  })
}

export function useDeleteNote(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (note: Note) => {
      const { error } = await supabase.from('notes').delete().eq('id', note.id)
      if (error) throw error
      if (note.photo_path) await supabase.storage.from(NOTE_PHOTO_BUCKET).remove([note.photo_path])
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: noteKeys.notes(householdId) }),
  })
}

// ---------------------------------------------------------------------------
// Shopping list
// ---------------------------------------------------------------------------
export function useAddShopping(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ names, list }: { names: string[]; list: ShoppingListKey }) => addToShoppingList(householdId, names, null, list),
    onSettled: () => queryClient.invalidateQueries({ queryKey: noteKeys.shopping(householdId) }),
  })
}

/** Move an item to another list. Updates the screen straight away. */
export function useMoveShopping(householdId: string) {
  const queryClient = useQueryClient()
  const key = noteKeys.shopping(householdId)
  return useMutation({
    mutationFn: async ({ id, list }: { id: string; list: ShoppingListKey }) => {
      const { error } = await supabase.from('shopping_items').update({ list }).eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, list }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<ShoppingItem[]>(key)
      queryClient.setQueryData<ShoppingItem[]>(key, (items) => items?.map((i) => (i.id === id ? { ...i, list } : i)))
      return { before }
    },
    onError: (_e, _v, context) => queryClient.setQueryData(key, context?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

/** Tick an item bought (or untick it). Updates the screen straight away. */
export function useToggleBought(householdId: string) {
  const queryClient = useQueryClient()
  const key = noteKeys.shopping(householdId)
  return useMutation({
    mutationFn: async ({ item, memberId }: { item: ShoppingItem; memberId: string }) => {
      const patch = item.bought_at ? { bought_at: null, bought_by: null } : { bought_at: new Date().toISOString(), bought_by: memberId }
      const { error } = await supabase.from('shopping_items').update(patch).eq('id', item.id)
      if (error) throw error
    },
    onMutate: async ({ item, memberId }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<ShoppingItem[]>(key)
      queryClient.setQueryData<ShoppingItem[]>(key, (items) =>
        items?.map((i) => (i.id === item.id ? { ...i, bought_at: i.bought_at ? null : new Date().toISOString(), bought_by: i.bought_at ? null : memberId } : i)),
      )
      return { before }
    },
    onError: (_e, _v, context) => queryClient.setQueryData(key, context?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

export function useDeleteShopping(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('shopping_items').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: noteKeys.shopping(householdId) }),
  })
}
