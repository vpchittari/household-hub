import type { FoodItem, FoodPlace } from '../../lib/database.types'

/** One line on the "Just shopped" screen, before saving. */
export type GroceryDraft = {
  /** Client-made id, used for new items so a photo can be uploaded under it. */
  id: string
  name: string
  place: FoodPlace
  category: string
  icon: string
  count: number
  keepsDays: number | null
  photo?: Blob
}

export type PutAwayPlan = {
  inserts: (Pick<FoodItem, 'id' | 'name' | 'place' | 'category' | 'icon' | 'count' | 'keeps_days' | 'bought_on'> & { photo?: Blob })[]
  updates: { id: string; patch: Partial<Pick<FoodItem, 'level' | 'count' | 'bought_on' | 'keeps_days'>>; photo?: Blob; oldPhoto: string | null }[]
}

export const sameFood = (a: { name: string; place: string }, b: { name: string; place: string }) =>
  a.place === b.place && a.name.trim().toLowerCase() === b.name.trim().toLowerCase()

/**
 * Decide what saving a shopping trip does:
 * - Two lines for the same food and place are merged (counts add up).
 * - Something you already have is restocked, not duplicated:
 *     ran out    -> full again, count = what you bought, bought today
 *     still some -> count goes up; the date stays (the older pack decides
 *                   when it's getting old)
 * - Anything else is a new item.
 */
export function planPutAway(drafts: GroceryDraft[], existing: FoodItem[], boughtOn: string): PutAwayPlan {
  const merged: GroceryDraft[] = []
  for (const d of drafts) {
    const twin = merged.find((m) => sameFood(m, d))
    if (twin) {
      twin.count = Math.min(99, twin.count + d.count)
      twin.photo ??= d.photo
    } else {
      merged.push({ ...d, name: d.name.trim() })
    }
  }

  const plan: PutAwayPlan = { inserts: [], updates: [] }
  for (const d of merged) {
    const have = existing.find((e) => sameFood(e, d))
    if (!have) {
      plan.inserts.push({
        id: d.id,
        name: d.name,
        place: d.place,
        category: d.category,
        icon: d.icon,
        count: d.count,
        keeps_days: d.keepsDays,
        bought_on: boughtOn,
        photo: d.photo,
      })
    } else if (have.level === 'out') {
      plan.updates.push({
        id: have.id,
        patch: { level: 'full', count: d.count, bought_on: boughtOn, keeps_days: have.keeps_days ?? d.keepsDays },
        photo: d.photo,
        oldPhoto: have.photo_path,
      })
    } else {
      plan.updates.push({ id: have.id, patch: { count: Math.min(99, have.count + d.count) }, photo: d.photo, oldPhoto: have.photo_path })
    }
  }
  return plan
}
