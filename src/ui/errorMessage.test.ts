import { describe, expect, it } from 'vitest'
import { errorMessage } from './errorMessage'

describe('errorMessage', () => {
  it('reads Error objects', () => {
    expect(errorMessage(new Error('Boom'))).toBe('Boom')
  })

  it('reads Supabase database errors, which are plain objects', () => {
    expect(
      errorMessage({ message: 'permission denied for table members', details: null, hint: null, code: '42501' }),
    ).toBe('permission denied for table members (code 42501)')
    expect(errorMessage({ message: 'Bad', details: 'More', hint: 'Try this', code: '' })).toBe('Bad · More · Try this')
  })

  it('never prints [object Object]', () => {
    expect(errorMessage({ weird: true })).toBe('{"weird":true}')
    expect(errorMessage('plain text')).toBe('plain text')
  })
})
