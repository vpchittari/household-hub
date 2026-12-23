import { describe, expect, it } from 'vitest'
import type { GroceryTrip, MealItem, MealSlot } from '../../lib/database.types'
import { guessMealIcon } from './icons'
import { byPerson, cookTally, hasPersonal, copyWeek, inStock, isEmpty, isOwnMeals, mealCounts, nextSlot, parseMoney, prepTargets, slotSummary, spending, weekDays, weekStart } from './plan'

const A = 'm-alex'
const S = 'm-sam'
const item = (name: string, o: Partial<MealItem> = {}): MealItem => ({ meal_id: null, name, icon: null, for: null, ...o })
let n = 0
const slot = (day: string, s: MealSlot['slot'], o: Partial<MealSlot> = {}): MealSlot => ({
  id: `s${++n}`,
  household_id: 'h',
  day,
  slot: s,
  kind: 'meal',
  items: [],
  cooked_by: [],
  place: null,
  cost: null,
  paid_by: null,
  split: false,
  updated_at: '',
  updated_by: null,
  ...o,
})

describe('weeks and times', () => {
  it('weeks start on Monday', () => {
    expect(weekStart(new Date(2026, 11, 14))).toBe('2026-12-14') // Monday
    expect(weekStart(new Date(2026, 11, 20))).toBe('2026-12-14') // Sunday
    expect(weekDays('2026-12-28')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  })
  it('the next meal follows the clock', () => {
    expect(nextSlot(new Date(2026, 11, 14, 8))).toBe('breakfast')
    expect(nextSlot(new Date(2026, 11, 14, 12))).toBe('lunch')
    expect(nextSlot(new Date(2026, 11, 14, 18))).toBe('dinner')
  })
})

describe('what a slot says', () => {
  it('lists items, or "Own meals" when people eat different things', () => {
    const breakfast = slot('2026-12-14', 'breakfast', { items: [item('French toast', { icon: '🍞' }), item('Kale smoothie', { icon: '🥬' })] })
    expect(slotSummary(breakfast)).toBe('🍞 French toast + 🥬 Kale smoothie')
    const lunch = slot('2026-12-14', 'lunch', { items: [item('Cereal', { for: A }), item('Eggs', { for: S })] })
    expect(isOwnMeals(lunch)).toBe(true)
    expect(slotSummary(lunch, true)).toBe('👥 Own meals')
    expect(slotSummary(lunch)).toBe('Cereal + Eggs')
    expect(byPerson(lunch.items).map((g) => g.for)).toEqual([A, S])
  })
  it('a shared meal with an extra for one person is not "own meals"', () => {
    const breakfast = slot('2026-12-14', 'breakfast', { items: [item('French toast'), item('Kale smoothie', { for: A })] })
    expect(isOwnMeals(breakfast)).toBe(false)
    expect(hasPersonal(breakfast)).toBe(true)
    expect(slotSummary(breakfast, true)).toBe('French toast + Kale smoothie')
    expect(isOwnMeals(slot('2026-12-14', 'lunch', { items: [item('Cereal', { for: A })] }))).toBe(false) // just one person eating
    expect(slotSummary(slot('2026-12-14', 'lunch', { kind: 'own', items: [item('Cereal', { for: A })] }), true)).toBe('👥 Own meals')
  })
  it('delivery and eating out show the place', () => {
    expect(slotSummary(slot('2026-12-15', 'dinner', { kind: 'delivery', place: 'Thai Basil' }))).toBe('🛵 Delivery · Thai Basil')
    expect(slotSummary(slot('2026-12-15', 'dinner', { kind: 'out' }))).toBe('🍽️ Eating out')
  })
  it('an empty meal is nothing', () => {
    expect(isEmpty(undefined)).toBe(true)
    expect(isEmpty(slot('2026-12-14', 'lunch'))).toBe(true)
    expect(isEmpty(slot('2026-12-14', 'lunch', { kind: 'own' }))).toBe(false)
  })
})

describe('who cooked', () => {
  const slots = [
    slot('2026-12-14', 'breakfast', { items: [item('Toast')], cooked_by: [A, S] }), // together: both
    slot('2026-12-14', 'dinner', { items: [item('Curry')], cooked_by: [A] }),
    slot('2026-12-15', 'lunch', { items: [item('Curry', { prep: true })], cooked_by: [A] }), // reheated meal prep
    slot('2026-12-15', 'dinner', { kind: 'delivery', cooked_by: [] }),
    slot('2026-12-07', 'dinner', { items: [item('Pasta')], cooked_by: [S] }), // last week
  ]
  it('counts this week, together counts for both, leftovers and delivery do not', () => {
    expect(cookTally(slots, [A, S], '2026-12-14')).toEqual([
      { memberId: A, meals: 2 },
      { memberId: S, meals: 1 },
    ])
    expect(cookTally(slots, [A, S], '2026-12-01')[1].meals).toBe(2)
  })
})

describe('food spending', () => {
  const trip = (shopped_on: string, total: number | string | null): GroceryTrip => ({ id: shopped_on, household_id: 'h', shopped_on, total, store: null, tax: null, items: [], receipt_paths: [], created_at: '', created_by: null })
  it('adds groceries, delivery and eating out for the month', () => {
    const s = spending(
      [
        slot('2026-12-02', 'dinner', { kind: 'delivery', cost: '42.50' }),
        slot('2026-12-09', 'dinner', { kind: 'delivery', cost: 31.1 }),
        slot('2026-12-12', 'dinner', { kind: 'out', cost: 68 }),
        slot('2026-12-13', 'dinner', { kind: 'delivery', cost: null }), // planned, no cost yet
        slot('2026-11-30', 'dinner', { kind: 'out', cost: 50 }), // last month
      ],
      [trip('2026-12-01', '86.40'), trip('2026-12-08', 120), trip('2026-12-10', null), trip('2026-11-28', 99)],
      '2026-12-01',
      '2026-12-31',
    )
    expect(s).toEqual({ groceries: 206.4, trips: 3, delivery: 73.6, orders: 3, out: 68, outings: 1, total: 348 })
  })
  it('reads typed amounts', () => {
    expect(parseMoney('42.50')).toBe(42.5)
    expect(parseMoney('$12')).toBe(12)
    expect(parseMoney('12,5')).toBe(12.5)
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('12.345')).toBeNaN()
    expect(parseMoney('abc')).toBeNaN()
  })
})

describe('planning helpers', () => {
  it('copies last week without who cooked, costs, skipped meals or days already planned', () => {
    const slots = [
      slot('2026-12-07', 'breakfast', { items: [item('Cereal')], cooked_by: [A] }),
      slot('2026-12-08', 'dinner', { kind: 'delivery', place: 'Thai', cost: 40 }),
      slot('2026-12-09', 'lunch', { kind: 'skipped' }),
      slot('2026-12-13', 'dinner', { items: [item('Pizza')] }),
      slot('2026-12-20', 'dinner', { items: [item('Tacos')] }), // this Sunday is already planned
    ]
    expect(copyWeek(slots, '2026-12-07', '2026-12-14')).toEqual([
      { day: '2026-12-14', slot: 'breakfast', kind: 'meal', items: [item('Cereal')], place: null },
      { day: '2026-12-15', slot: 'dinner', kind: 'delivery', items: [], place: 'Thai' },
    ])
  })
  it('meal prep fills the next free lunches and dinners', () => {
    const slots = [slot('2026-12-15', 'lunch', { items: [item('Sandwich')] })]
    expect(prepTargets(slots, '2026-12-14', 'dinner', 3)).toEqual([
      { day: '2026-12-15', slot: 'dinner' },
      { day: '2026-12-16', slot: 'lunch' },
    ])
    expect(prepTargets(slots, '2026-12-14', 'lunch', 2)).toEqual([{ day: '2026-12-14', slot: 'dinner' }])
    expect(prepTargets(slots, '2026-12-14', 'dinner', 1)).toEqual([])
  })
  it('counts meals eaten, for "most eaten first"', () => {
    const counts = mealCounts([slot('2026-12-14', 'breakfast', { items: [item('Cereal')] }), slot('2026-12-15', 'breakfast', { items: [item('cereal'), item('Banana')] })])
    expect(counts.get('cereal')).toBe(2)
  })
  it('matches ingredients to food in stock', () => {
    const food = [
      { name: 'Chicken thighs', level: 'full' },
      { name: 'Rice', level: 'low' },
      { name: 'Onion', level: 'out' },
    ]
    expect(inStock('2 lb chicken thighs', food)).toBe(true)
    expect(inStock('rice', food)).toBe(true)
    expect(inStock('1 onion', food)).toBe(false)
    expect(inStock('curry paste', food)).toBe(false)
  })
  it('guesses a picture from the name', () => {
    expect(guessMealIcon('French toast')).toBe('🍞')
    expect(guessMealIcon('Kale smoothie')).toBe('🥤')
    expect(guessMealIcon('Boxed mac & cheese')).toBe('🧀')
    expect(guessMealIcon('Grandma special')).toBe('🍽️')
  })
})
