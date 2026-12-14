import { addDays, format, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import type { GroceryTrip, MealItem, MealSlot, MealSlotKey, MealSlotKind } from '../../lib/database.types'

/**
 * The meal plan's rules, with no React or database: weeks, what a slot says,
 * who cooked, food spending, copying a week, and meal-prep leftovers.
 */

export const SLOTS: { key: MealSlotKey; label: string; short: string }[] = [
  { key: 'breakfast', label: 'Breakfast', short: 'Breakf.' },
  { key: 'lunch', label: 'Lunch', short: 'Lunch' },
  { key: 'dinner', label: 'Dinner', short: 'Dinner' },
  { key: 'snacks', label: 'Snacks', short: 'Snacks' },
]
export const slotLabel = (key: MealSlotKey) => SLOTS.find((s) => s.key === key)!.label
const slotIndex = (key: MealSlotKey) => SLOTS.findIndex((s) => s.key === key)

export const KINDS: Record<Exclude<MealSlotKind, 'meal'>, { icon: string; label: string }> = {
  delivery: { icon: '🛵', label: 'Delivery' },
  out: { icon: '🍽️', label: 'Eating out' },
  leftovers: { icon: '♻️', label: 'Leftovers' },
  own: { icon: '👥', label: 'Own meals' },
  skipped: { icon: '⏭️', label: 'Skipped' },
}

export const ymd = (d: Date) => format(d, 'yyyy-MM-dd')

/** Weeks start on Monday, like Chores. */
export const weekStart = (d: Date) => ymd(startOfWeek(d, { weekStartsOn: 1 }))
export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => ymd(addDays(parseISO(start), i)))
export const shiftDay = (day: string, days: number) => ymd(addDays(parseISO(day), days))
export const monthStart = (d: Date) => ymd(startOfMonth(d))

/** The meal to highlight now: breakfast until 10:30, lunch until 3, then dinner. */
export function nextSlot(now: Date): MealSlotKey {
  const t = now.getHours() * 60 + now.getMinutes()
  return t < 10 * 60 + 30 ? 'breakfast' : t < 15 * 60 ? 'lunch' : 'dinner'
}

type SlotLike = Pick<MealSlot, 'kind' | 'items' | 'cooked_by' | 'place' | 'cost'>

/** Is nothing planned or logged in this slot? */
export const isEmpty = (s: SlotLike | undefined) =>
  !s || (s.kind === 'meal' && s.items.length === 0 && s.cooked_by.length === 0 && !s.place && s.cost == null)

/**
 * Everyone eats their own thing: "Own meals", or items that are each just
 * for one person (cereal for one, eggs for the other). A shared meal with an
 * extra for one person (French toast for both, a smoothie for one) isn't.
 */
export const isOwnMeals = (s: Pick<MealSlot, 'kind' | 'items'>) =>
  s.kind === 'own' || (s.kind === 'meal' && s.items.length > 1 && s.items.every((i) => i.for !== null) && new Set(s.items.map((i) => i.for)).size > 1)

/** Someone has something just for them: worth a "who eats what" line. */
export const hasPersonal = (s: Pick<MealSlot, 'kind' | 'items'>) => (s.kind === 'meal' || s.kind === 'own') && s.items.some((i) => i.for !== null)

const itemText = (i: MealItem) => `${i.icon ? i.icon + ' ' : ''}${i.name}`
export const itemsText = (items: MealItem[]) => items.map(itemText).join(' + ')

/**
 * A slot in one line. `compact` (the week view) says "Own meals" when people
 * eat different things; otherwise it lists everything.
 */
export function slotSummary(s: Pick<MealSlot, 'kind' | 'items' | 'place'> | undefined, compact = false): string {
  if (!s) return ''
  if (s.kind === 'own') return compact || s.items.length === 0 ? `${KINDS.own.icon} Own meals` : `${KINDS.own.icon} Own meals · ${itemsText(s.items)}`
  if (s.kind !== 'meal') {
    const k = KINDS[s.kind]
    const extra = s.place ? ` · ${s.place}` : s.items.length ? ` · ${s.items.map((i) => i.name).join(', ')}` : ''
    return `${k.icon} ${k.label}${extra}`
  }
  if (compact && isOwnMeals(s)) return `${KINDS.own.icon} Own meals`
  return itemsText(s.items)
}

/** Who eats what: one group per person, with "everyone" (null) first. */
export function byPerson(items: MealItem[]): { for: string | null; items: MealItem[] }[] {
  const groups = new Map<string | null, MealItem[]>()
  for (const i of items) groups.set(i.for, [...(groups.get(i.for) ?? []), i])
  return [...groups].map(([f, list]) => ({ for: f, items: list })).sort((a, b) => Number(a.for !== null) - Number(b.for !== null))
}

/** Cooking counts when someone made a meal (not delivery, eating out, or reheated meal-prep leftovers). */
export const countsAsCooking = (s: Pick<MealSlot, 'kind' | 'items'>) => s.kind === 'meal' && s.items.some((i) => !i.prep)

/** Meals cooked per person from `from` (a day) on. Cooking together counts for both. */
export function cookTally(slots: MealSlot[], memberIds: string[], from: string): { memberId: string; meals: number }[] {
  const counts = new Map(memberIds.map((id) => [id, 0]))
  for (const s of slots) {
    if (s.day < from || !countsAsCooking(s)) continue
    for (const id of s.cooked_by) if (counts.has(id)) counts.set(id, counts.get(id)! + 1)
  }
  return memberIds.map((memberId) => ({ memberId, meals: counts.get(memberId)! }))
}

/** Postgres numeric comes back as a string or a number. */
export const money = (v: number | string | null | undefined): number | null => (v == null || v === '' ? null : Math.round(Number(v) * 100) / 100)
export const dollars = (n: number) => `$${Number.isInteger(n) ? n.toFixed(0) : n.toFixed(2)}`

/** "12.5", "$12.50", "12,50" → 12.5. Empty → null. Anything else → NaN. */
export function parseMoney(text: string): number | null {
  const t = text.replace(/[$\s]/g, '').replace(',', '.')
  if (t === '') return null
  if (!/^\d{1,5}(\.\d{0,2})?$/.test(t)) return NaN
  return Math.round(Number(t) * 100) / 100
}

export type Spending = { groceries: number; trips: number; delivery: number; orders: number; out: number; outings: number; total: number }

/** Food spending from `from` to `to` (days, both included). */
export function spending(slots: MealSlot[], trips: GroceryTrip[], from: string, to: string): Spending {
  const r: Spending = { groceries: 0, trips: 0, delivery: 0, orders: 0, out: 0, outings: 0, total: 0 }
  for (const t of trips) {
    if (t.shopped_on < from || t.shopped_on > to) continue
    r.trips++
    r.groceries += money(t.total) ?? 0
  }
  for (const s of slots) {
    if (s.day < from || s.day > to) continue
    if (s.kind === 'delivery') {
      r.orders++
      r.delivery += money(s.cost) ?? 0
    } else if (s.kind === 'out') {
      r.outings++
      r.out += money(s.cost) ?? 0
    }
  }
  const round = (n: number) => Math.round(n * 100) / 100
  r.groceries = round(r.groceries)
  r.delivery = round(r.delivery)
  r.out = round(r.out)
  r.total = round(r.groceries + r.delivery + r.out)
  return r
}

/** How often each meal was eaten, by lower-case name: the picker lists favourites first. */
export function mealCounts(slots: MealSlot[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const s of slots) for (const i of s.items) counts.set(i.name.toLowerCase(), (counts.get(i.name.toLowerCase()) ?? 0) + 1)
  return counts
}

export type PlanRow = Pick<MealSlot, 'day' | 'slot' | 'kind' | 'items' | 'place'>

/**
 * What to copy from one week into another: what was on, not who cooked or
 * what it cost. Skipped meals, and meals already planned in the new week,
 * are left out.
 */
export function copyWeek(slots: MealSlot[], fromStart: string, toStart: string): PlanRow[] {
  const from = new Set(weekDays(fromStart))
  const to = weekDays(toStart)
  const taken = new Set(slots.filter((s) => to.includes(s.day) && !isEmpty(s)).map((s) => `${s.day}|${s.slot}`))
  const gap = Math.round((parseISO(toStart).getTime() - parseISO(fromStart).getTime()) / 86400000)
  return slots
    .filter((s) => from.has(s.day) && !isEmpty(s) && s.kind !== 'skipped')
    .map((s) => ({ day: shiftDay(s.day, gap), slot: s.slot, kind: s.kind, items: s.items, place: s.place }))
    .filter((s) => !taken.has(`${s.day}|${s.slot}`))
}

/**
 * Meal prep: a recipe that makes `makes` meals, cooked for `day`'s `slot`.
 * Its leftovers go into the next free lunches and dinners (at most
 * makes − 1 of them, within a week).
 */
export function prepTargets(slots: MealSlot[], day: string, slot: MealSlotKey, makes: number): { day: string; slot: MealSlotKey }[] {
  const out: { day: string; slot: MealSlotKey }[] = []
  const taken = (d: string, k: MealSlotKey) => slots.some((s) => s.day === d && s.slot === k && !isEmpty(s))
  for (let i = 0; i <= 7 && out.length < makes - 1; i++) {
    const date = shiftDay(day, i)
    for (const k of ['lunch', 'dinner'] as const) {
      if (out.length >= makes - 1) break
      if (i === 0 && slotIndex(k) <= slotIndex(slot)) continue
      if (!taken(date, k)) out.push({ day: date, slot: k })
    }
  }
  return out
}

const AMOUNT = /^[\d\s./½¼¾-]+\s*(lbs?|oz|g|kg|ml|l|cups?|tbsp|tsp|cans?|cloves?|bunch|packs?|pieces?)?\s+/i

/** Does an ingredient line match food in stock? ("2 lb chicken thighs" ↔ "Chicken thighs") */
export function inStock(line: string, foods: { name: string; level: string }[]): boolean {
  const l = line.toLowerCase().replace(AMOUNT, '').trim()
  if (l.length < 3) return false
  return foods.some((f) => {
    if (f.level === 'out') return false
    const n = f.name.toLowerCase().trim()
    return n.length >= 3 && (l.includes(n) || n.includes(l))
  })
}
