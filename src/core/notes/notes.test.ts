import { describe, expect, it } from 'vitest'
import { findDate, ymd } from './dates'
import { normalizeSort } from './normalize'
import { findShopping, sortWithRules } from './rules'
import { findTracking, findUrls, safeUrl, shortenLinks, splitLinks } from './links'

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

describe('packages, returns and links', () => {
  it('the return example: due Feb 1, banner 3 days before, drop-off at Whole Foods', () => {
    const s = sortWithRules('return water bottle for amazon at whole foods due by feb 1st', NOW)
    expect(s).toMatchObject({
      kind: 'return',
      visibility: 'me',
      icon: '↩️',
      title: 'Return water bottle to Amazon',
      place: 'Whole Foods',
      event_on: '2027-02-01',
      remind_on: '2027-01-29',
    })
  })

  it('a return without a date shows today', () => {
    expect(sortWithRules('return the shoes to Target', NOW)).toMatchObject({ kind: 'return', remind_on: '2026-12-08' })
    expect(sortWithRules('Return his call', NOW).kind).not.toBe('return')
  })

  it('a pasted UPS number becomes a package with its tracking page, shared, banner on delivery day', () => {
    const s = sortWithRules('1Z999AA10123456784 arriving thursday', NOW)
    expect(s).toMatchObject({
      kind: 'package',
      visibility: 'everyone',
      place: 'UPS',
      url: 'https://www.ups.com/track?tracknum=1Z999AA10123456784',
      event_on: '2026-12-10',
      remind_on: '2026-12-10',
    })
    expect(sortWithRules('1Z999AA10123456784', NOW)).toMatchObject({ title: 'UPS package', remind_on: null })
  })

  it('a tracking link: the link is kept, its numbers are not read as a date', () => {
    const s = sortWithRules('cat tree from Chewy https://www.fedex.com/fedextrack/?trknbr=12/20/123456789012 out for delivery', NOW)
    expect(s).toMatchObject({ kind: 'package', place: 'Chewy', event_on: '2026-12-08', remind_on: '2026-12-08' })
    expect(s.url).toBe('https://www.fedex.com/fedextrack/?trknbr=12/20/123456789012')
  })

  it('"ordered … arriving" is a package; a present stays private', () => {
    expect(sortWithRules('Ordered cat food on Amazon, arriving tomorrow', NOW)).toMatchObject({ kind: 'package', place: 'Amazon', visibility: 'everyone', remind_on: '2026-12-09' })
    expect(sortWithRules('ordered his Christmas present, arriving friday', NOW)).toMatchObject({ kind: 'package', visibility: 'me' })
    expect(sortWithRules('sibling coming this weekend, order a cake', NOW).kind).not.toBe('package')
  })

  it('any note keeps its link', () => {
    const s = sortWithRules('recipe for french toast https://example.com/toast. try it', NOW)
    expect(s.url).toBe('https://example.com/toast')
    expect(s.title).toBe('Recipe for french toast')
  })

  it("Gemini can't make up a link, and a vague answer doesn't undo a package", () => {
    const s = normalizeSort({ kind: 'reminder', url: 'https://evil.example', visibility: 'everyone', event_on: '2026-12-10', remind_on: '2026-12-09', place: 'UPS' }, '1Z999AA10123456784 thursday', NOW)
    expect(s).toMatchObject({ kind: 'package', url: 'https://www.ups.com/track?tracknum=1Z999AA10123456784', remind_on: '2026-12-10', place: 'UPS' })
    expect(normalizeSort({ kind: 'package', visibility: 'everyone' }, 'ordered a birthday gift for mom, arriving friday', NOW).visibility).toBe('me')
  })
})

describe('link helpers', () => {
  it('finds, splits and shortens links; only http(s)', () => {
    expect(findUrls('see https://a.com/x, and http://b.org.')).toEqual(['https://a.com/x', 'http://b.org'])
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(safeUrl('ups.com/track')).toBe('https://ups.com/track')
    expect(splitLinks('go to https://a.com/x.')).toEqual([{ text: 'go to ' }, { text: 'https://a.com/x', url: 'https://a.com/x' }, { text: '.' }])
    expect(shortenLinks('track https://www.ups.com/track?x=1 now')).toBe('track 🔗ups.com now')
  })

  it('tracking numbers by carrier, but not phone or order numbers', () => {
    expect(findTracking('9400111899223817496730')?.carrier).toBe('USPS')
    expect(findTracking('TBA123456789012')?.carrier).toBe('Amazon')
    expect(findTracking('fedex 123456789012')?.url).toBe('https://www.fedex.com/fedextrack/?trknbr=123456789012')
    expect(findTracking('call 2155551234')).toBeNull()
    expect(findTracking('order 123456789012')).toBeNull()
  })
})
