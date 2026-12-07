import { describe, expect, it } from 'vitest'
import type { FoodItem } from '../../lib/database.types'
import { FOOD_CATALOG, foodDefaults, guessCategory, keepsDays } from './foods'
import { getFreshness, shortAge } from './freshness'
import { finishOne } from './levels'
import { parseGroceryLine, parseGroceryList } from './parse'
import { planPutAway, type GroceryDraft } from './putAway'

const day = (d: number) => new Date(2026, 11, d, 12, 0)

describe('food defaults', () => {
  it('knows common groceries', () => {
    expect(foodDefaults('salmon')).toMatchObject({ name: 'Salmon', category: 'fish', place: 'freezer', icon: '🐟' })
    expect(foodDefaults('Milk')).toMatchObject({ category: 'dairy', place: 'fridge', icon: '🥛' })
    expect(foodDefaults('cumin')).toMatchObject({ category: 'spices', place: 'spices' })
    expect(foodDefaults('chips')).toMatchObject({ category: 'snacks', place: 'pantry' })
  })

  it('guesses a food group for names it has never seen', () => {
    expect(guessCategory('Wild Alaskan sockeye salmon')).toBe('fish')
    expect(guessCategory('Bone-in chicken thigh family pack')).toBe('poultry')
    expect(guessCategory('Sourdough bread')).toBe('bakery')
    expect(guessCategory('Earl Grey tea')).toBe('tea')
    expect(guessCategory('Sambar powder')).toBe('spices')
    expect(guessCategory('Mystery box')).toBe('other')
    expect(foodDefaults('Mystery box')).toMatchObject({ name: 'Mystery box', place: 'other', icon: '🧺' })
  })

  it('has no duplicate names in the catalog', () => {
    const names = FOOD_CATALOG.map((f) => f.name.toLowerCase())
    expect(new Set(names).size).toBe(names.length)
  })

  it('uses the house rules for how long things keep', () => {
    expect(keepsDays('produce', 'produce')).toBe(7)
    expect(keepsDays('dairy', 'fridge', 14)).toBe(14) // milk
    expect(keepsDays('eggs', 'fridge')).toBe(21)
    expect(keepsDays('staples', 'pantry')).toBe(730) // flour, sugar
    expect(keepsDays('fish', 'fridge')).toBe(2)
    expect(keepsDays('fish', 'fridge', 90)).toBe(2) // salmon's 90 days is for the freezer only
    expect(keepsDays('fish', 'freezer', 90)).toBe(90)
    expect(keepsDays('other', 'other')).toBeNull()
  })
})

describe('freshness', () => {
  it('counts calendar days since buying', () => {
    expect(getFreshness({ bought_on: '2026-12-07', keeps_days: 14 }, day(7))).toEqual({ kind: 'fresh', age: 0, daysLeft: 14 })
  })

  it('warns in the last fifth of its life', () => {
    expect(getFreshness({ bought_on: '2026-12-01', keeps_days: 14 }, day(12)).kind).toBe('soon') // 3 days left
    expect(getFreshness({ bought_on: '2026-12-01', keeps_days: 7 }, day(7))).toEqual({ kind: 'soon', age: 6, daysLeft: 1 })
  })

  it('flags things past how long they keep', () => {
    expect(getFreshness({ bought_on: '2026-12-01', keeps_days: 2 }, day(5))).toEqual({ kind: 'old', age: 4, daysOver: 2 })
  })

  it('ignores things without a shelf life', () => {
    expect(getFreshness({ bought_on: '2026-12-01', keeps_days: null }, day(5))).toEqual({ kind: 'none', age: 4 })
  })

  it('writes short ages', () => {
    expect([0, 3, 20, 100, 800].map(shortAge)).toEqual(['today', '3d', '2w', '3mo', '2y'])
  })
})

describe('finishing one', () => {
  it('opens the next pack when there are several', () => {
    expect(finishOne({ count: 2, level: 'low' })).toEqual({ count: 1, level: 'full' })
  })
  it('marks the last one out', () => {
    expect(finishOne({ count: 1, level: 'half' })).toEqual({ count: 1, level: 'out' })
  })
})

describe('parsing a pasted list', () => {
  it('reads counts written different ways', () => {
    expect(parseGroceryLine('2 salmon')).toEqual({ name: 'Salmon', count: 2 })
    expect(parseGroceryLine('chicken thighs x3')).toEqual({ name: 'Chicken thighs', count: 3 })
    expect(parseGroceryLine('2x tilapia')).toEqual({ name: 'Tilapia', count: 2 })
    expect(parseGroceryLine('Eggs (2)')).toEqual({ name: 'Eggs', count: 2 })
    expect(parseGroceryLine('Tea ×2')).toEqual({ name: 'Tea', count: 2 })
  })

  it('drops bullets, checkboxes and numbering', () => {
    expect(['- milk', '• bread', '[ ] chips', '☐ tea', '1. cumin', '[x] eggs'].map((l) => parseGroceryLine(l)?.name)).toEqual([
      'Milk',
      'Bread',
      'Chips',
      'Tea',
      'Cumin',
      'Eggs',
    ])
  })

  it('splits lines and commas and skips blanks', () => {
    expect(parseGroceryList('milk, eggs\n\n2 bread\n   ')).toEqual([
      { name: 'Milk', count: 1 },
      { name: 'Eggs', count: 1 },
      { name: 'Bread', count: 2 },
    ])
  })
})

describe('putting groceries away', () => {
  const draft = (name: string, place: GroceryDraft['place'], count = 1): GroceryDraft => ({
    id: `new-${name}-${place}`,
    name,
    place,
    category: 'other',
    icon: '🧺',
    count,
    keepsDays: 7,
  })
  const have = (name: string, place: FoodItem['place'], level: FoodItem['level'], count = 1): FoodItem => ({
    id: `old-${name}`,
    household_id: 'h',
    name,
    place,
    category: 'other',
    icon: null,
    level,
    count,
    bought_on: '2026-11-30',
    keeps_days: 14,
    photo_path: `h/old-${name}/1.jpg`,
    notes: null,
    updated_at: '',
    created_at: '',
    created_by: null,
  })

  it('adds new things and merges repeated lines', () => {
    const plan = planPutAway([draft('Chicken thighs', 'freezer'), draft('chicken thighs ', 'freezer'), draft('Tea', 'pantry')], [], '2026-12-07')
    expect(plan.updates).toEqual([])
    expect(plan.inserts.map((i) => [i.name, i.count, i.bought_on])).toEqual([
      ['Chicken thighs', 2, '2026-12-07'],
      ['Tea', 1, '2026-12-07'],
    ])
  })

  it('restocks something that ran out, keeping its photo', () => {
    const plan = planPutAway([draft('milk', 'fridge')], [have('Milk', 'fridge', 'out')], '2026-12-07')
    expect(plan.inserts).toEqual([])
    expect(plan.updates).toEqual([
      { id: 'old-Milk', patch: { level: 'full', count: 1, bought_on: '2026-12-07', keeps_days: 14 }, photo: undefined, oldPhoto: 'h/old-Milk/1.jpg' },
    ])
  })

  it('adds to the count of something you still have, keeping the older date', () => {
    const plan = planPutAway([draft('Eggs', 'fridge', 2)], [have('Eggs', 'fridge', 'half', 1)], '2026-12-07')
    expect(plan.updates[0].patch).toEqual({ count: 3 })
  })

  it('treats the same food in another place as a different item', () => {
    const plan = planPutAway([draft('Salmon', 'fridge')], [have('Salmon', 'freezer', 'full')], '2026-12-07')
    expect(plan.inserts).toHaveLength(1)
  })
})
