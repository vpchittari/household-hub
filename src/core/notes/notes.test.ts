import { describe, expect, it } from 'vitest'
import { findDate, ymd } from './dates'
import { normalizeSort } from './normalize'
import { findShopping, sortWithRules } from './rules'

// Tuesday 8 December 2026, mid-morning.
const NOW = new Date(2026, 11, 8, 10, 0)
const on = (text: string) => {
  const f = findDate(text, NOW)
  return f ? ymd(f.date) : null
}

describe('finding dates in words', () => {
  it('understands the usual phrases', () => {
    expect(on('do it today')).toBe('2026-12-08')
    expect(on('tomorrow')).toBe('2026-12-09')
    expect(on('this weekend')).toBe('2026-12-12')
    expect(on('next weekend')).toBe('2026-12-19')
    expect(on('friday')).toBe('2026-12-11')
    expect(on('next tuesday')).toBe('2026-12-15')
    expect(on('next week')).toBe('2026-12-14')
    expect(on('next month')).toBe('2027-01-01')
    expect(on('in 3 days')).toBe('2026-12-11')
    expect(on('in two weeks')).toBe('2026-12-22')
    expect(on('Dec 20th')).toBe('2026-12-20')
    expect(on('3 March')).toBe('2027-03-03')
    expect(on('12/31')).toBe('2026-12-31')
    expect(on('buy for Christmas')).toBe('2026-12-25')
  })

  it("doesn't mistake ordinary words for days", () => {
    expect(on('sat on the couch in the sun')).toBeNull()
    expect(on('random thought about cats')).toBeNull()
  })
})

describe("sorting the household's example notes on the phone", () => {
  it('"out of tissues" → shared shopping', () => {
    expect(sortWithRules('Out of tissues', NOW)).toMatchObject({ kind: 'buy', visibility: 'everyone', shopping: ['Tissues'], icon: '🧻', remind_on: null })
    expect(sortWithRules('buy more tissues', NOW).shopping).toEqual(['Tissues'])
  })

  it('sibling visit → buy bread (banner Friday) plus a to-do', () => {
    const s = sortWithRules('sibling coming this weekend - buy bread. Also tell him to bring extra controller', NOW)
    expect(s).toMatchObject({
      kind: 'buy',
      visibility: 'everyone',
      event_on: '2026-12-12',
      remind_on: '2026-12-11',
      shopping: ['Bread'],
      person: 'sibling',
      title: 'Sibling coming this weekend',
    })
    expect(s.todos).toEqual(['Buy bread', 'Tell him to bring extra controller'])
  })

  it('a Christmas gift idea is private, with a banner two weeks before', () => {
    expect(sortWithRules('he likes this item. Buy for Christmas', NOW)).toMatchObject({
      kind: 'gift',
      visibility: 'me',
      event_on: '2026-12-25',
      remind_on: '2026-12-11',
      shopping: [],
    })
  })

  it('packing for next month starts reminding on the 1st', () => {
    expect(sortWithRules('Pack extra toothbrush for in-laws house next month', NOW)).toMatchObject({
      kind: 'packing',
      visibility: 'me',
      remind_on: '2027-01-01',
      icon: '🪥',
    })
  })

  it('money owed', () => {
    expect(sortWithRules('friend owes me $20 for food', NOW)).toMatchObject({ kind: 'money', visibility: 'me', amount: 20, person: 'friend', remind_on: null })
  })

  it('a home fix is for everyone and shows from today', () => {
    expect(sortWithRules('closet lightbulb is out. Need to replace.', NOW)).toMatchObject({
      kind: 'todo',
      visibility: 'everyone',
      remind_on: '2026-12-08',
      icon: '💡',
      shopping: [],
    })
  })

  it('a personal reminder is private', () => {
    expect(sortWithRules('period starting soon', NOW)).toMatchObject({ kind: 'reminder', visibility: 'me', remind_on: '2026-12-08', icon: '🌸' })
  })

  it('a random thought is just a thought', () => {
    expect(sortWithRules('what if the cats had tiny hats', NOW)).toMatchObject({ kind: 'thought', visibility: 'me', remind_on: null })
  })

  it('finds items to buy but ignores vague ones', () => {
    expect(findShopping('we ran out of paper towels and buy dish soap')).toEqual(['Dish soap', 'Paper towels'])
    expect(findShopping('buy it later')).toEqual([])
  })
})

describe("checking Gemini's answer", () => {
  const text = 'he likes this item. Buy for Christmas'

  it('uses a good answer as it is', () => {
    const s = normalizeSort(
      { title: 'Christmas gift idea for him', icon: '🎁', kind: 'gift', visibility: 'me', event_on: '2026-12-25', remind_on: '2026-12-11', amount: null, person: 'husband', shopping: [], todos: [] },
      text,
      NOW,
    )
    expect(s).toMatchObject({ title: 'Christmas gift idea for him', person: 'husband', remind_on: '2026-12-11' })
  })

  it('never shares a gift idea, even if the AI says to', () => {
    const s = normalizeSort({ kind: 'gift', visibility: 'everyone', shopping: ['Blue sweater'] }, text, NOW)
    expect(s.visibility).toBe('me')
    expect(s.shopping).toEqual([])
    expect(s.todos).toEqual(['Buy blue sweater'])
  })

  it('falls back to the phone for missing or odd fields', () => {
    const s = normalizeSort({ kind: 'party', visibility: 'world', event_on: 'next week', remind_on: '2020-01-01', amount: -5, title: '' }, 'friend owes me $20', NOW)
    expect(s).toMatchObject({ kind: 'money', visibility: 'me', event_on: null, amount: null, title: 'Friend owes me $20' })
    expect(s.remind_on).toBeNull() // too far in the past to trust
  })

  it('moves a reminder from earlier this year up to today', () => {
    expect(normalizeSort({ kind: 'reminder', remind_on: '2026-12-01' }, 'x', NOW).remind_on).toBe('2026-12-08')
  })

  it('copes with nonsense', () => {
    expect(normalizeSort('not json', 'out of tissues', NOW)).toMatchObject({ kind: 'buy', title: 'Out of tissues' })
  })
})
