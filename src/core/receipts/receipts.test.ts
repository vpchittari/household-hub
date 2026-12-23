import { describe, expect, it } from 'vitest'
import type { FoodItem, PetSupply, ReceiptLine, ShoppingItem } from '../../lib/database.types'
import { breakdown, normalizeReceipt, sumCheck } from './read'
import { kitchenDrafts, routeLines, routeTag, sameThing } from './route'

const TODAY = '2026-12-23'
const line = (name: string, price: number | null, kind: ReceiptLine['kind'] = 'food', quantity = 1): ReceiptLine => ({ name, raw: name.toUpperCase(), quantity, price, kind })

describe('normalizeReceipt', () => {
  it('keeps a good answer, tidied', () => {
    const r = normalizeReceipt(
      {
        store: "  Trader Joe's ",
        date: '2026-12-22',
        total: 12.499,
        tax: 0.5,
        tip: null,
        items: [{ raw: 'ORG  BABY SPINACH 5OZ', name: 'baby spinach', quantity: 2, price: 7.98, kind: 'food' }],
      },
      TODAY,
    )
    expect(r).toEqual({
      store: "Trader Joe's",
      date: '2026-12-22',
      total: 12.5,
      tax: 0.5,
      tip: null,
      items: [{ raw: 'ORG BABY SPINACH 5OZ', name: 'Baby spinach', quantity: 2, price: 7.98, kind: 'food' }],
    })
  })

  it('falls back safely on nonsense', () => {
    const r = normalizeReceipt({ store: 5, date: '2027-05-01', total: 'lots', tax: -1, items: [{ name: '', raw: '' }, { name: 'Soap', quantity: 0, kind: 'shoes', price: 'x' }] }, TODAY)
    expect(r.store).toBeNull()
    expect(r.date).toBe(TODAY) // the future isn't allowed
    expect(r.total).toBeNull()
    expect(r.tax).toBeNull()
    expect(r.items).toEqual([{ name: 'Soap', raw: '', quantity: 1, price: null, kind: 'other' }])
    expect(normalizeReceipt(null, TODAY)).toEqual({ store: null, date: TODAY, total: null, tax: null, tip: null, items: [] })
  })

  it('drops anything that looks like a card or account number', () => {
    const r = normalizeReceipt({ items: [line('VISA ************4821', 47), line('Card 4111111111111111', 1), line('Eggs', 4.29)] }, TODAY)
    expect(r.items.map((i) => i.name)).toEqual(['Eggs'])
    expect(normalizeReceipt({ store: 'ACCT #12345' }, TODAY).store).toBeNull()
  })
})

describe('sumCheck and breakdown', () => {
  const items = [line('Eggs', 4.29), line('Paper towels', 6.99, 'household'), line('Litter', 18.99, 'cat')]
  it('says when the lines plus tax add up to the total', () => {
    expect(sumCheck({ items, tax: 1.95, tip: null, total: 32.22 })).toEqual({ lines: 30.27, diff: 0, ok: true })
    expect(sumCheck({ items, tax: 1.95, tip: null, total: 40 })?.ok).toBe(false)
    expect(sumCheck({ items: [], tax: null, tip: null, total: 5 })).toBeNull()
    expect(sumCheck({ items: [line('Eggs', null)], tax: null, tip: null, total: 5 })).toBeNull()
  })
  it('splits spending by kind, with tax', () => {
    expect(breakdown(items, 1.95)).toEqual([
      { key: 'food', label: 'Groceries', amount: 4.29 },
      { key: 'household', label: 'Household', amount: 6.99 },
      { key: 'cat', label: 'Cats', amount: 18.99 },
      { key: 'tax', label: 'Tax', amount: 1.95 },
    ])
  })
})

describe('sameThing', () => {
  it('matches everyday names loosely but not by accident', () => {
    expect(sameThing('Whole milk', 'Milk')).toBe(true)
    expect(sameThing('Paper towels', 'paper towel')).toBe(true)
    expect(sameThing('Cat litter', 'Litter')).toBe(true)
    expect(sameThing('Tea', 'Steak')).toBe(false)
    expect(sameThing('Eggs', 'Eggplant')).toBe(false)
    expect(sameThing('', 'Milk')).toBe(false)
  })
})

describe('routeLines', () => {
  const food = [{ id: 'f1', name: 'Spinach', place: 'fridge', category: 'greens', icon: '🥬', level: 'out', count: 1, keeps_days: 5, bought_on: '2026-12-01', photo_path: null }] as FoodItem[]
  const shopping = [
    { id: 's1', name: 'eggs', bought_at: null },
    { id: 's2', name: 'milk', bought_at: '2026-12-20' },
  ] as ShoppingItem[]
  const supplies = [{ id: 'p1', name: 'Litter', icon: '🪣', count: 1 }] as PetSupply[]

  it('ticks the list, restocks food you have, adds new food, and counts cat supplies', () => {
    const routed = routeLines([line('Eggs', 4.29), line('Baby spinach', 3.49), line('Milk', 3.99), line('Cat litter', 18.99, 'cat'), line('Dish soap', 3, 'household')], { food, shopping, supplies })
    expect(routed.map((r) => routeTag(r).text)).toEqual(['✓ on list', 'restock', 'kitchen', 'cats: bought', 'household'])
    expect(routed[0].listIds).toEqual(['s1'])
    expect(routed[2].listIds).toEqual([]) // milk was already bought
    expect(routed[1].food?.id).toBe('f1')
    expect(routed[3].supply?.id).toBe('p1')
  })

  it('makes kitchen lines that restock under the name you already use', () => {
    const routed = routeLines([line('Baby spinach', 3.49, 'food', 2), line('Dish soap', 3, 'household')], { food, shopping: [], supplies: [] })
    const drafts = kitchenDrafts(routed, () => 'new-id')
    expect(drafts).toEqual([{ id: 'new-id', name: 'Spinach', place: 'fridge', category: 'greens', icon: '🥬', count: 2, keepsDays: 5 }])
    expect(kitchenDrafts([{ ...routed[0], on: false }], () => 'x')).toEqual([])
  })
})
