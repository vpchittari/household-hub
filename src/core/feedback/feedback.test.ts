import { describe, expect, it } from 'vitest'
import type { Feedback } from '../../lib/database.types'
import { bugContext, deviceName, feedbackAsText } from './hooks'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'

const item = (o: Partial<Feedback>): Feedback => ({
  id: 'f', household_id: 'h', kind: 'idea', text: '', context: null, done_at: null, created_at: '2026-12-11T15:00:00Z', created_by: 'u-alex', ...o,
})

describe('bugs & ideas', () => {
  it('names the phone', () => {
    expect(deviceName(IPHONE)).toBe('iPhone iOS 18.1')
    expect(deviceName('Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe('Android 15')
    expect(bugContext('Notes', IPHONE)).toMatch(/^Notes · v[\w.]+ · iPhone iOS 18\.1$/)
  })

  it('copies open items as a list, bugs first, skipping done ones', () => {
    const text = feedbackAsText(
      [
        item({ text: 'Add a recipes tab', created_by: 'u-sam' }),
        item({ kind: 'bug', text: 'Banner hides\nthe tab bar', context: 'Home · v0.6.0 · iPhone iOS 18.1' }),
        item({ text: 'Old idea', done_at: '2026-12-11T16:00:00Z' }),
      ],
      (id) => (id === 'u-sam' ? 'Sam' : 'Alex'),
    )
    expect(text).toContain('🐞 Bugs\n- Banner hides the tab bar (Alex, Dec 11, Home · v0.6.0 · iPhone iOS 18.1)')
    expect(text).toContain('💡 Ideas\n- Add a recipes tab (Sam, Dec 11)')
    expect(text).not.toContain('Old idea')
    expect(text.indexOf('Bugs')).toBeLessThan(text.indexOf('Ideas'))
  })
})
