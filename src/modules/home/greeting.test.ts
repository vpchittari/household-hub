import { describe, expect, it } from 'vitest'
import { greeting, greetingEmoji } from './greeting'

describe('greeting', () => {
  it('changes with the time of day', () => {
    expect(greeting(new Date(2026, 11, 4, 7, 0))).toBe('Good morning')
    expect(greeting(new Date(2026, 11, 4, 12, 0))).toBe('Good afternoon')
    expect(greeting(new Date(2026, 11, 4, 16, 59))).toBe('Good afternoon')
    expect(greeting(new Date(2026, 11, 4, 17, 0))).toBe('Good evening')
  })

  it('picks a sunrise, sun, sunset or moon', () => {
    expect(greetingEmoji(new Date(2026, 11, 4, 2, 0))).toBe('🌙')
    expect(greetingEmoji(new Date(2026, 11, 4, 7, 0))).toBe('🌅')
    expect(greetingEmoji(new Date(2026, 11, 4, 13, 0))).toBe('☀️')
    expect(greetingEmoji(new Date(2026, 11, 4, 18, 0))).toBe('🌇')
    expect(greetingEmoji(new Date(2026, 11, 4, 22, 0))).toBe('🌙')
  })
})
