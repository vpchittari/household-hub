import { describe, expect, it } from 'vitest'
import { isLongEnough, looksLikeEmail, normalizeEmail } from './login'

describe('login helpers', () => {
  it('normalizes emails', () => {
    expect(normalizeEmail('  Me@Example.COM ')).toBe('me@example.com')
  })

  it('spots obviously wrong emails', () => {
    expect(looksLikeEmail('me@example.com')).toBe(true)
    expect(looksLikeEmail('me@example')).toBe(false)
    expect(looksLikeEmail('me example.com')).toBe(false)
  })

  it('needs passwords of at least 8 characters', () => {
    expect(isLongEnough('1234567')).toBe(false)
    expect(isLongEnough('12345678')).toBe(true)
  })
})
