import { differenceInCalendarDays, format } from 'date-fns'
import type { FoodItem, PetSupply, ShoppingItem, ShoppingListKey } from '../../lib/database.types'
import { supplyLevel } from '../cats/supplies'
import { placeOf } from '../kitchen/places'

/**
 * The three shopping lists, and the suggestions on "Going shopping".
 * Pure functions only (no data access), so they're easy to test.
 */

export type ShoppingListInfo = {
  key: ShoppingListKey
  label: string
  icon: string
  /** One line under the list's name. */
  blurb: string
  empty: string
}

export const SHOPPING_LISTS: ShoppingListInfo[] = [
  { key: 'grocery', label: 'Groceries', icon: '🛒', blurb: 'The next shop.', empty: 'Nothing on the grocery list.' },
  { key: 'urgent', label: 'Get soon', icon: '⚡', blurb: 'Shown on Home until you tick it off.', empty: 'Nothing urgent. 🎉' },
  { key: 'wishlist', label: 'Wishlist', icon: '✨', blurb: 'Would be nice to have. No rush.', empty: 'Nothing on the wishlist yet.' },
]

export function listOf(key: string | null | undefined): ShoppingListInfo {
  return SHOPPING_LISTS.find((l) => l.key === key) ?? SHOPPING_LISTS[0]
}

export function isShoppingList(key: string | null | undefined): key is ShoppingListKey {
  return SHOPPING_LISTS.some((l) => l.key === key)
}

const NO_RUSH = /\b(not urgent|no rush|no hurry|whenever|someday|some day|one day|eventually|wish ?list|would be (nice|good|great|cool)|nice to have|good to have|would like|i'?d like|want (a|an|some|new|one)\b)/i
const URGENT = /\b(urgent(ly)?|asap|a\.s\.a\.p|right away|immediately|today|tonight|this morning|this evening|before (work|bed|dinner|tomorrow)|don'?t forget|remind me|need .{0,30}\bby\b)/i

/** Which list a note's "to buy" items go on, from its words. Groceries unless it sounds urgent or like a wish. */
export function guessShoppingList(text: string): ShoppingListKey {
  if (NO_RUSH.test(text)) return 'wishlist'
  if (URGENT.test(text)) return 'urgent'
  return 'grocery'
}

/** "Bananas", "banana " and "BANANA" are the same thing. */
export function itemKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/(es|s)$/, '')
}

export type Suggestion = {
  name: string
  icon: string | null
  /** Why it's suggested, e.g. "Out · Fridge", "Bought 3× lately". */
  reason: string
  source: 'kitchen' | 'cats' | 'before'
}

const MAX_BEFORE = 8

/**
 * Things you might want on this shop, most useful first:
 *  1. kitchen food that's out, then running low,
 *  2. cat supplies that are out or low,
 *  3. things you've bought before (most often first), if not bought in the last few days.
 * Anything already on a list is left out, and each thing appears once.
 */
export function buildSuggestions({
  food,
  supplies,
  history,
  onList,
  now,
}: {
  food: Pick<FoodItem, 'name' | 'icon' | 'level' | 'place'>[]
  supplies: Pick<PetSupply, 'name' | 'icon' | 'count' | 'low_at'>[]
  history: Pick<ShoppingItem, 'name' | 'bought_at'>[]
  onList: string[]
  now: Date
}): Suggestion[] {
  const seen = new Set(onList.map(itemKey))
  const out: Suggestion[] = []
  const push = (s: Suggestion) => {
    const key = itemKey(s.name)
    if (!key || seen.has(key)) return
    seen.add(key)
    out.push(s)
  }

  const kitchen = food.filter((f) => f.level === 'out' || f.level === 'low').sort((a, b) => Number(b.level === 'out') - Number(a.level === 'out'))
  for (const f of kitchen) push({ name: f.name, icon: f.icon, reason: `${f.level === 'out' ? 'Out' : 'Running low'} · ${placeOf(f.place).label}`, source: 'kitchen' })

  for (const s of supplies) {
    const level = supplyLevel(s)
    if (level !== 'good') push({ name: s.name, icon: s.icon, reason: level === 'out' ? 'Cat supply · out' : 'Cat supply · on the last one', source: 'cats' })
  }

  const byName = new Map<string, { name: string; times: number; last: string }>()
  for (const h of history) {
    if (!h.bought_at) continue
    const key = itemKey(h.name)
    const entry = byName.get(key)
    if (!entry) byName.set(key, { name: h.name, times: 1, last: h.bought_at })
    else {
      entry.times += 1
      if (h.bought_at > entry.last) entry.last = h.bought_at
    }
  }
  const before = [...byName.values()]
    .filter((e) => differenceInCalendarDays(now, new Date(e.last)) >= 3)
    .sort((a, b) => b.times - a.times || b.last.localeCompare(a.last))
    .slice(0, MAX_BEFORE)
  for (const e of before) {
    push({ name: e.name, icon: null, reason: e.times > 1 ? `Bought ${e.times}× lately` : `Bought ${format(new Date(e.last), 'MMM d')}`, source: 'before' })
  }

  return out
}
