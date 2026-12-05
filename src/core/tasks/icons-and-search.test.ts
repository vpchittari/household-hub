import { describe, expect, it } from 'vitest'
import { choreIcon, guessChoreIcon } from './icons'
import { searchTasks } from './search'

describe('guessChoreIcon', () => {
  it('picks an icon from the chore name', () => {
    expect(guessChoreIcon('Clean pink litter box')).toBe('🐾')
    expect(guessChoreIcon('Empty dishwasher')).toBe('🍽️')
    expect(guessChoreIcon('Wash bedsheets')).toBe('🛏️')
    expect(guessChoreIcon('Clean stove top')).toBe('🍳')
    expect(guessChoreIcon('Clean water fountain')).toBe('⛲')
    expect(guessChoreIcon('Something unusual')).toBe('✨')
  })

  it('prefers the icon you picked', () => {
    expect(choreIcon({ icon: '🦄', title: 'Wash bedsheets' })).toBe('🦄')
    expect(choreIcon({ icon: null, title: 'Wash bedsheets' })).toBe('🛏️')
  })
})

describe('searchTasks', () => {
  const tasks = [
    { title: 'Clean bathroom' },
    { title: 'Clean pink litter box' },
    { title: 'Clean blue litter box' },
    { title: 'Deep clean pink litter box' },
    { title: 'Empty dishwasher' },
  ]

  it('matches the start of each word you type', () => {
    expect(searchTasks('clean pink', tasks).map((t) => t.title)).toEqual([
      'Clean pink litter box',
      'Deep clean pink litter box',
    ])
    expect(searchTasks('pi lit', tasks).map((t) => t.title)).toEqual([
      'Clean pink litter box',
      'Deep clean pink litter box',
    ])
    expect(searchTasks('DISH', tasks).map((t) => t.title)).toEqual(['Empty dishwasher'])
  })

  it('falls back to "contains" when no word starts that way', () => {
    expect(searchTasks('washer', tasks).map((t) => t.title)).toEqual(['Empty dishwasher'])
  })

  it('returns the first few when nothing is typed, and nothing for no match', () => {
    expect(searchTasks('', tasks, 2)).toHaveLength(2)
    expect(searchTasks('mow lawn', tasks)).toEqual([])
  })
})
