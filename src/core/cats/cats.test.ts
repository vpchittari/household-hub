import { describe, expect, it } from 'vitest'
import { careArtName } from './art'
import { byCareOrder, careLevel, flagOf } from './care'
import { dayHistory, doseHistory, doseState, showReorder } from './doses'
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
  it('only flags Soon and Due (overdue shows as Due)', () => {
    expect(['good', 'soon', 'due', 'overdue', 'new'].map((l) => flagOf(l as never))).toEqual([null, 'soon', 'due', 'due', null])
  })
  it('keeps a steady order: kind, then name', () => {
    const list = [
      { care: 'teeth' as const, title: 'Brush teeth · Mochi' },
      { care: 'litter' as const, title: 'Pink litter box' },
      { care: 'fountain' as const, title: 'Water fountain' },
      { care: 'litter' as const, title: 'Gray litter box' },
    ].sort(byCareOrder)
    expect(list.map((t) => t.title)).toEqual(['Gray litter box', 'Pink litter box', 'Water fountain', 'Brush teeth · Mochi'])
  })
})

describe('pictures', () => {
  it('picks the right picture for each kind of care', () => {
    expect(careArtName({ care: 'scoop', title: 'Scoop litter boxes' })).toBe('litter-gray')
    expect(careArtName({ care: 'litter', title: 'Gray litter box' })).toBe('litter-gray-clean')
    expect(careArtName({ care: 'litter', title: 'Pink litter box' })).toBe('litter-pink-clean')
    expect(careArtName({ care: 'litter', title: 'Automatic litter box' })).toBe('litter-auto')
    expect(careArtName({ care: 'feeder', title: 'Refill automatic feeder' })).toBe('feeder')
    expect(careArtName({ care: 'reorder', title: 'Reorder Gabapentin' })).toBe('medicine')
    expect(careArtName({ care: 'other', title: 'Wash cat beds' })).toBeNull()
    expect(careArtName({ care: null, title: 'Vacuum' })).toBeNull()
  })
})

describe('daily scooping', () => {
  it('shows who scooped each day of the week', () => {
    const logs = [
      { task_id: 's', done_at: daysAgo(0, 8), member_id: 'm1' },
      { task_id: 's', done_at: daysAgo(2, 20), member_id: 'm2' },
      { task_id: 's', done_at: daysAgo(2, 9), member_id: 'm1' },
      { task_id: 'other', done_at: daysAgo(1, 9), member_id: 'm1' },
    ]
    const week = dayHistory('s', logs, NOW)
    expect(week).toHaveLength(7)
    expect(week[6]).toMatchObject({ label: 'Today', isToday: true })
    expect(week[6].logs.map((l) => l.member_id)).toEqual(['m1'])
    expect(week[5].logs).toEqual([])
    expect(week[4].logs.map((l) => l.member_id)).toEqual(['m2', 'm1'])
  })
})

describe('reordering medicine', () => {
  const reorder = (last: string | null) => ({ interval_value: 2, interval_max: 3, interval_unit: 'weeks' as const, last_done_at: last })
  it('stays hidden until 14 days after the last order', () => {
    expect(showReorder(reorder(daysAgo(0)), NOW)).toBe(false)
    expect(showReorder(reorder(daysAgo(13)), NOW)).toBe(false)
    expect(showReorder(reorder(daysAgo(14)), NOW)).toBe(true)
    expect(showReorder(reorder(daysAgo(30)), NOW)).toBe(true)
    expect(showReorder(reorder(null), NOW)).toBe(true)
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
    const plan = planCareSetup({ ...DEFAULT_SETUP, nailsPetIds: ['p1', 'p2'], teethPetIds: ['p1'], medicine: { ...DEFAULT_SETUP.medicine!, petId: 'p1', name: 'Gabapentin' } }, pets)
    const titles = plan.tasks.map((t) => t.title)
    expect(titles).toEqual([
      'Scoop litter boxes',
      'Gray litter box',
      'Pink litter box',
      'Automatic litter box',
      'Water fountain deep clean',
      'Clean cat plates',
      'Refill automatic feeder',
      'Nail trim · Mochi',
      'Brush teeth · Mochi',
      'Nail trim · Biscuit',
      'Gabapentin',
      'Gabapentin',
      'Reorder Gabapentin',
    ])
    expect(plan.tasks[0]).toMatchObject({ care: 'scoop', interval_value: 1, interval_unit: 'days', area: 'cats' })
    expect(plan.tasks[1]).toMatchObject({ care: 'litter', interval_value: 3, interval_max: 4, interval_unit: 'weeks', area: 'cats' })
    expect(plan.tasks[3]).toMatchObject({ title: 'Automatic litter box', icon: '🤖', interval_value: 1, interval_unit: 'months', interval_max: null })
    expect(plan.tasks.some((t) => t.title === 'Brush teeth · Biscuit')).toBe(false) // Biscuit has no teeth
    expect(plan.tasks.find((t) => t.care === 'feeder')).toMatchObject({ interval_value: 1, interval_unit: 'weeks', area: 'cats' })
    expect(plan.tasks.filter((t) => t.care === 'dose').map((t) => t.time_of_day)).toEqual(['morning', 'evening'])
    expect(plan.tasks.at(-1)).toMatchObject({ care: 'reorder', area: 'meds', interval_value: 2, interval_max: 3, pet_id: 'p1' })
    expect(plan.logReorderNow).toBe(true)
    expect(plan.supplies.map((s) => [s.name, s.count, s.unit])).toEqual([
      ['Cat litter', 4, 'box'],
      ['Dry cat food', 4, 'bag'],
      ['Wet cat food', 6, 'case'],
    ])
  })

  it('gives every task the same columns, so a multi-row insert never sends null for a required one', () => {
    const plan = planCareSetup({ ...DEFAULT_SETUP, nailsPetIds: ['p1'], teethPetIds: ['p1'], medicine: { ...DEFAULT_SETUP.medicine!, name: 'Gabapentin' } }, pets)
    for (const t of plan.tasks) {
      expect(t.time_of_day, t.title).toBeTruthy()
      expect(typeof t.show_banner, t.title).toBe('boolean')
      expect(t.effort, t.title).toBeGreaterThan(0)
    }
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
    expect(guessCare('Scoop litter')).toBe('scoop')
    expect(guessCare('Deep clean pink litter box')).toBe('litter')
    expect(guessCare('Refill cat feeder')).toBe('feeder')
    expect(looksLikeCatCare('Scoop')).toBe(true)
  })
})
