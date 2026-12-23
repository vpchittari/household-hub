import { supabase } from '../../lib/supabase'
import type { FoodItem, ReceiptLine } from '../../lib/database.types'
import { planPutAway } from '../kitchen/putAway'
import { kitchenDrafts, type Routed } from './route'
import type { Receipt } from './read'

/**
 * Saving a checked receipt does it all at once: the grocery trip (with its
 * lines and photos) for food spending, food put away in the kitchen, the
 * shopping list ticked off, and cat supplies counted. Everything it changed
 * is remembered so Undo can put it all back.
 */

export const RECEIPT_BUCKET = 'receipts'

export type SavedReceipt = {
  tripId: string
  store: string | null
  total: number | null
  kitchen: { added: string[]; restocked: string[] }
  ticked: string[]
  supplies: { name: string; count: number }[]
  photos: number
  undo: UndoInfo
}

export type UndoInfo = {
  tripId: string
  photoPaths: string[]
  foodAdded: string[]
  foodRestocked: { id: string; before: Pick<FoodItem, 'level' | 'count' | 'bought_on' | 'keeps_days'> }[]
  listTicked: string[]
  supplies: { id: string; count: number }[]
}

export async function saveReceipt(args: {
  householdId: string
  memberId: string
  receipt: Receipt
  routed: Routed[]
  photos: Blob[]
  food: FoodItem[]
}): Promise<SavedReceipt> {
  const { householdId, memberId, receipt, routed, photos, food } = args
  const tripId = crypto.randomUUID()
  const undo: UndoInfo = { tripId, photoPaths: [], foodAdded: [], foodRestocked: [], listTicked: [], supplies: [] }

  // 1. The photos, then the trip.
  for (const [i, photo] of photos.entries()) {
    const path = `${householdId}/${tripId}/${i + 1}.jpg`
    const { error } = await supabase.storage.from(RECEIPT_BUCKET).upload(path, photo, { contentType: 'image/jpeg' })
    if (error) throw error
    undo.photoPaths.push(path)
  }
  const items: ReceiptLine[] = routed.map((r) => r.line)
  const { error: tripError } = await supabase.from('grocery_trips').insert({
    id: tripId,
    household_id: householdId,
    shopped_on: receipt.date,
    total: receipt.total,
    store: receipt.store?.trim() || null,
    tax: receipt.tax,
    items,
    receipt_paths: undo.photoPaths,
  })
  if (tripError) throw tripError

  // 2. Food into the kitchen: new things added, things you have restocked.
  const plan = planPutAway(kitchenDrafts(routed, () => crypto.randomUUID()), food, receipt.date)
  if (plan.inserts.length) {
    const rows = plan.inserts.map(({ photo: _photo, ...row }) => ({ ...row, household_id: householdId, photo_path: null }))
    const { error } = await supabase.from('food_items').insert(rows, { defaultToNull: false })
    if (error) throw error
    undo.foodAdded = rows.map((r) => r.id)
  }
  for (const u of plan.updates) {
    const was = food.find((f) => f.id === u.id)!
    const { error } = await supabase.from('food_items').update(u.patch).eq('id', u.id)
    if (error) throw error
    undo.foodRestocked.push({ id: u.id, before: { level: was.level, count: was.count, bought_on: was.bought_on, keeps_days: was.keeps_days } })
  }

  // 3. Tick off the shopping list.
  const listIds = [...new Set(routed.filter((r) => r.on).flatMap((r) => r.listIds))]
  if (listIds.length) {
    const { error } = await supabase.from('shopping_items').update({ bought_at: new Date().toISOString(), bought_by: memberId }).in('id', listIds).is('bought_at', null)
    if (error) throw error
    undo.listTicked = listIds
  }

  // 4. Cat supplies: count what was bought.
  const supplies: SavedReceipt['supplies'] = []
  for (const r of routed.filter((x) => x.on && x.supply)) {
    const s = r.supply!
    const count = Math.min(999, s.count + r.line.quantity)
    const { error } = await supabase.from('pet_supplies').update({ count, updated_by: memberId }).eq('id', s.id)
    if (error) throw error
    undo.supplies.push({ id: s.id, count: s.count })
    supplies.push({ name: s.name, count })
  }

  return {
    tripId,
    store: receipt.store,
    total: receipt.total,
    kitchen: {
      added: plan.inserts.map((i) => i.name),
      restocked: plan.updates.map((u) => food.find((f) => f.id === u.id)!.name),
    },
    ticked: routed.filter((r) => r.on && r.listIds.length).map((r) => r.line.name),
    supplies,
    photos: undo.photoPaths.length,
    undo,
  }
}

/** Put back everything a saved receipt changed. */
export async function undoReceipt(undo: UndoInfo): Promise<void> {
  const check = ({ error }: { error: unknown }) => {
    if (error) throw error
  }
  if (undo.foodAdded.length) check(await supabase.from('food_items').delete().in('id', undo.foodAdded))
  for (const f of undo.foodRestocked) check(await supabase.from('food_items').update(f.before).eq('id', f.id))
  if (undo.listTicked.length) check(await supabase.from('shopping_items').update({ bought_at: null, bought_by: null }).in('id', undo.listTicked))
  for (const s of undo.supplies) check(await supabase.from('pet_supplies').update({ count: s.count }).eq('id', s.id))
  check(await supabase.from('grocery_trips').delete().eq('id', undo.tripId))
  if (undo.photoPaths.length) await supabase.storage.from(RECEIPT_BUCKET).remove(undo.photoPaths)
}
