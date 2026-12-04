import { describe, expect, it } from 'vitest'
import { looksLikeCode, looksLikeEmail, normalizeCode, normalizeEmail } from './emailCode'

describe('login helpers', () => {
  it('normalizes emails', () => {
    expect(normalizeEmail('  Me@Example.COM ')).toBe('me@example.com')
  })

  it('accepts codes typed with spaces or dashes', () => {
    expect(normalizeCode('123 456')).toBe('123456')
    expect(normalizeCode('123-456')).toBe('123456')
    expect(looksLikeCode('123 456')).toBe(true)
    expect(looksLikeCode('12345')).toBe(false)
  })

  it('spots obviously wrong emails', () => {
    expect(looksLikeEmail('me@example.com')).toBe(true)
    expect(looksLikeEmail('me@example')).toBe(false)
    expect(looksLikeEmail('me example.com')).toBe(false)
  })
})
