import { describe, expect, it } from 'vitest'
import { careLevel } from './care'
import { doseHistory, doseState } from './doses'
import { DEFAULT_SETUP, guessCare, looksLikeCatCare, planCareSetup } from './setup'
import { countWord, daysLeft, describeDaysLeft, supplyLevel } from './supplies'

// Saturday 12 December 2026, 10 am.
const NOW = new Date(2026, 11, 12, 10, 0)
const daysAgo = (n: number, hour = 9) => new Date(2026, 11, 12 - n, hour, 0).toISOString()

describe('care levels', () => {
  const litter = (last: string | null) => ({ interval_value: 3, interval_max: 4, interval_unit: 'weeks' as const, last_done_at: last })
  it('colours a 3–4 week litter box clean', () => {
    expect(careLevel(litter(null), NOW)).toBe('new')
    expect(careLevel(litter(daysAgo(3)), NOW)).toBe('good')
    expect(careLevel(litter(daysAgo(19)), NOW)).toBe('soon')
    expect(careLevel(litter(daysAgo(24)), NOW)).toBe('due')
    expect(careLevel(litter(daysAgo(29)), NOW)).toBe('overdue')
  })
  it('a weekly plate wash done today is good', () => {
    expect(careLevel({ interval_value: 1, interval_unit: 'weeks', last_done_at: daysAgo(0) }, NOW)).toBe('good')
  })
})

describe('medicine doses', () => {
  it('knows given, later, due and late', () => {
    expect(doseState('morning', daysAgo(0, 7), NOW)).toBe('given')
    expect(doseState('morning', daysAgo(1, 7), new Date(2026, 11, 12, 5, 0))).toBe('later')
    expect(doseState('morning', daysAgo(1, 7), new Date(2026, 11, 12, 8, 0))).toBe('due')
    expect(doseState('morning', daysAgo(1, 7), NOW)).toBe('due')
    expect(doseState('morning', daysAgo(1, 7), new Date(2026, 11, 12, 11, 30))).toBe('late')
    expect(doseState('evening', daysAgo(1, 19), NOW)).toBe('later')
  })

  it('builds a week of history, with who gave each dose', () => {
    const doses = [
      { id: 'am', time_of_day: 'morning' as const },
      { id: 'pm', time_of_day: 'evening' as const },
    ]
    const logs = [
      { task_id: 'am', done_at: daysAgo(0, 7), member_id: 'm1' },
      { task_id: 'pm', done_at: daysAgo(1, 19), member_id: 'm2' },
      { task_id: 'am', done_at: daysAgo(1, 8), member_id: 'm2' },
    ]
    const week = doseHistory(doses, logs, NOW)
    expect(week).toHaveLength(7)
    expect(week[6].label).toBe('Today')
    expect(week[6].slots.map((s) => s.state)).toEqual(['given', 'later'])
    expect(week[5].slots.map((s) => s.by)).toEqual(['m2', 'm2'])
    expect(week[4].slots.map((s) => s.state)).toEqual(['missed', 'missed'])
  })
})

describe('supplies', () => {
  it('is low on the last one and out at none', () => {
    expect(supplyLevel({ count: 4, low_at: 1 })).toBe('good')
    expect(supplyLevel({ count: 1, low_at: 1 })).toBe('low')
    expect(supplyLevel({ count: 0, low_at: 1 })).toBe('out')
  })
  it('says how long it lasts', () => {
    expect(countWord(4, 'box')).toBe('4 boxes')
    expect(countWord(1, 'case')).toBe('1 case')
    expect(daysLeft({ count: 4, lasts_days: 30, opened_at: daysAgo(10) }, NOW)).toBe(110)
    expect(describeDaysLeft(110)).toBe('about 4 months')
    expect(describeDaysLeft(20)).toBe('about 3 weeks')
    expect(daysLeft({ count: 3, lasts_days: null, opened_at: null }, NOW)).toBeNull()
  })
})

describe('setting up', () => {
  const pets = [
    { id: 'p1', name: 'Mochi' },
    { id: 'p2', name: 'Biscuit' },
  ]
  it("turns this household's routine into tasks and supplies", () => {
    const plan = planCareSetup({ ...DEFAULT_SETUP, groomPetIds: ['p1', 'p2'], medicine: { ...DEFAULT_SETUP.medicine!, petId: 'p1', name: 'Gabapentin' } }, pets)
    const titles = plan.tasks.map((t) => t.title)
    expect(titles).toEqual([
      'Metal box 1',
      'Metal box 2',
      'Automatic box',
      'Water fountain deep clean',
      'Clean cat plates',
      'Nail trim · Mochi',
      'Brush teeth · Mochi',
      'Nail trim · Biscuit',
      'Brush teeth · Biscuit',
      'Gabapentin',
      'Gabapentin',
      'Reorder Gabapentin',
    ])
    expect(plan.tasks[0]).toMatchObject({ care: 'litter', interval_value: 3, interval_max: 4, interval_unit: 'weeks', area: 'cats' })
    expect(plan.tasks[2].icon).toBe('🤖')
    expect(plan.tasks.filter((t) => t.care === 'dose').map((t) => t.time_of_day)).toEqual(['morning', 'evening'])
    expect(plan.tasks.at(-1)).toMatchObject({ care: 'reorder', area: 'meds', interval_value: 2, interval_max: 3, pet_id: 'p1' })
    expect(plan.logReorderNow).toBe(true)
    expect(plan.supplies.map((s) => [s.name, s.count, s.unit])).toEqual([
      ['Cat litter', 4, 'box'],
      ['Dry cat food', 4, 'bag'],
      ['Wet cat food', 6, 'case'],
    ])
  })

  it('skips medicine without a name', () => {
    const plan = planCareSetup(DEFAULT_SETUP, pets)
    expect(plan.tasks.some((t) => t.area === 'meds')).toBe(false)
    expect(plan.logReorderNow).toBe(false)
  })

  it('spots cat chores to move over', () => {
    expect(looksLikeCatCare('Clean pink litter box')).toBe(true)
    expect(looksLikeCatCare('Brush Mochi', ['Mochi'])).toBe(true)
    expect(looksLikeCatCare('Wash bedsheets')).toBe(false)
    expect(guessCare('Clean pink litter box')).toBe('litter')
    expect(guessCare('Wash water bowl')).toBe('fountain')
  })
})
