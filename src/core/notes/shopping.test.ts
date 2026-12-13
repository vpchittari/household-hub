import { describe, expect, it } from 'vitest'
import { buildSuggestions, guessShoppingList, itemKey, listOf } from './shopping'

describe('guessShoppingList', () => {
  it('puts everyday buys on groceries', () => {
    expect(guessShoppingList('out of tissues')).toBe('grocery')
    expect(guessShoppingList('buy milk and eggs')).toBe('grocery')
  })
  it('spots urgent ones', () => {
    expect(guessShoppingList('need batteries ASAP')).toBe('urgent')
    expect(guessShoppingList('buy stamps today')).toBe('urgent')
    expect(guessShoppingList("don't forget cat food")).toBe('urgent')
  })
  it('spots wishes, even when they say "not urgent"', () => {
    expect(guessShoppingList('would be nice to get a plant stand')).toBe('wishlist')
    expect(guessShoppingList('want a new blender')).toBe('wishlist')
    expect(guessShoppingList('buy a rug, not urgent')).toBe('wishlist')
  })
})

describe('itemKey', () => {
  it('ignores case, spaces and plurals', () => {
    expect(itemKey(' Bananas ')).toBe(itemKey('banana'))
    expect(itemKey('Paper  towels')).toBe(itemKey('paper towel'))
  })
})

describe('listOf', () => {
  it('falls back to groceries', () => {
    expect(listOf('nope').key).toBe('grocery')
    expect(listOf('urgent').label).toBe('Get soon')
  })
})

describe('buildSuggestions', () => {
  const now = new Date('2026-12-13T12:00:00')
  const days = (n: number) => new Date(now.getTime() - n * 864e5).toISOString()

  it('suggests out and low food first, then cat supplies, then things bought before', () => {
    const s = buildSuggestions({
      food: [
        { name: 'Rice', icon: '🍚', level: 'low', place: 'pantry' },
        { name: 'Milk', icon: '🥛', level: 'out', place: 'fridge' },
        { name: 'Cheese', icon: '🧀', level: 'full', place: 'fridge' },
      ],
      supplies: [
        { name: 'Litter', icon: '🪣', count: 1, low_at: 1 },
        { name: 'Wet food', icon: '🥫', count: 10, low_at: 2 },
      ],
      history: [
        { name: 'Bananas', bought_at: days(10) },
        { name: 'bananas', bought_at: days(5) },
        { name: 'Coffee', bought_at: days(20) },
      ],
      onList: [],
      now,
    })
    expect(s.map((x) => x.name)).toEqual(['Milk', 'Rice', 'Litter', 'Bananas', 'Coffee'])
    expect(s[0].reason).toBe('Out · Fridge')
    expect(s[1].reason).toBe('Running low · Pantry')
    expect(s[2].reason).toBe('Cat supply · on the last one')
    expect(s[3].reason).toBe('Bought 2× lately')
    expect(s[4].reason).toBe('Bought Nov 23')
  })

  it('leaves out what is already on a list, repeats, and things just bought', () => {
    const s = buildSuggestions({
      food: [{ name: 'Milk', icon: null, level: 'out', place: 'fridge' }],
      supplies: [],
      history: [
        { name: 'milk', bought_at: days(9) },
        { name: 'Eggs', bought_at: days(9) },
        { name: 'Bread', bought_at: days(1) },
      ],
      onList: ['Eggs'],
      now,
    })
    expect(s.map((x) => x.name)).toEqual(['Milk'])
  })
})
