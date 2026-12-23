import type { FoodItem, FoodPlace, PetSupply, ReceiptLine, ShoppingItem } from '../../lib/database.types'
import { foodDefaults, keepsDays } from '../kitchen/foods'
import type { GroceryDraft } from '../kitchen/putAway'
import type { PlaceKey } from '../kitchen/places'

/**
 * Where each receipt line goes: ticked off the shopping list, restocked or
 * added in the kitchen, or counted as bought in the cat supplies. No React,
 * no database.
 */

const singular = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)
export const words = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(singular)

/** "Whole milk" ↔ "Milk", "Paper towels" ↔ "paper towel", "Cat litter" ↔ "Litter". Not "Tea" ↔ "Steak". */
export function sameThing(a: string, b: string): boolean {
  const [x, y] = [words(a), words(b)]
  if (x.length === 0 || y.length === 0) return false
  const [short, long] = x.length <= y.length ? [x, y] : [y, x]
  if (short.join('').length < 3) return false
  return short.every((w) => long.includes(w))
}

export type Routed = {
  line: ReceiptLine
  /** Ticked on the review screen: unticked lines change nothing (they still count in the total). */
  on: boolean
  /** Shopping list items this ticks off. */
  listIds: string[]
  /** Food: already in the kitchen (restocked) or new. */
  food: FoodItem | null
  place: FoodPlace
  /** A cat supply this restocks. */
  supply: PetSupply | null
}

/** Decide where every line goes. Each shopping item and supply is matched at most once. */
export function routeLines(lines: ReceiptLine[], ctx: { food: FoodItem[]; shopping: ShoppingItem[]; supplies: PetSupply[] }): Routed[] {
  const openList = ctx.shopping.filter((s) => !s.bought_at)
  const usedList = new Set<string>()
  const usedSupply = new Set<string>()
  return lines.map((line) => {
    const listIds = openList.filter((s) => !usedList.has(s.id) && sameThing(s.name, line.name)).map((s) => s.id)
    listIds.forEach((id) => usedList.add(id))
    const supply = line.kind === 'cat' || line.kind === 'other' || line.kind === 'household' ? (ctx.supplies.find((s) => !usedSupply.has(s.id) && sameThing(s.name, line.name)) ?? null) : null
    if (supply) usedSupply.add(supply.id)
    const food = line.kind === 'food' ? (ctx.food.find((f) => f.name.toLowerCase() === line.name.toLowerCase()) ?? ctx.food.find((f) => sameThing(f.name, line.name)) ?? null) : null
    const place = (food?.place ?? foodDefaults(line.name).place) as FoodPlace
    return { line, on: true, listIds, food, place, supply }
  })
}

/** The label on a line: what will happen to it. */
export function routeTag(r: Routed): { text: string; tone: 'list' | 'restock' | 'kitchen' | 'cats' | 'none' | 'skip' } {
  if (!r.on) return { text: 'skip', tone: 'skip' }
  if (r.listIds.length) return { text: '✓ on list', tone: 'list' }
  if (r.supply) return { text: 'cats: bought', tone: 'cats' }
  if (r.line.kind === 'food') return r.food ? { text: 'restock', tone: 'restock' } : { text: 'kitchen', tone: 'kitchen' }
  return { text: r.line.kind === 'household' ? 'household' : r.line.kind === 'cat' ? 'cats' : 'other', tone: 'none' }
}

/** Kitchen lines for "put away": existing food keeps its name and place so it's restocked, not duplicated. */
export function kitchenDrafts(routed: Routed[], newId: () => string): GroceryDraft[] {
  return routed
    .filter((r) => r.on && r.line.kind === 'food')
    .map((r) => {
      const d = foodDefaults(r.line.name)
      const name = r.food && r.food.place === r.place ? r.food.name : r.line.name
      return {
        id: newId(),
        name,
        place: r.place,
        category: r.food?.category ?? d.category,
        icon: r.food?.icon ?? d.icon,
        count: Math.min(99, r.line.quantity),
        keepsDays: r.food?.keeps_days ?? keepsDays(d.category, r.place as PlaceKey, d.keeps),
      }
    })
}

/** An icon for a line on the review screen. */
export function lineIcon(r: Routed): string {
  if (r.supply) return r.supply.icon || '🐱'
  if (r.line.kind === 'food') return r.food?.icon || foodDefaults(r.line.name).icon
  return { household: '🧴', cat: '🐱', other: '🛍️', food: '🛒' }[r.line.kind]
}
