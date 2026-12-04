import { describe, expect, it } from 'vitest'
import { readEnv } from './env'

describe('readEnv', () => {
  it('accepts a URL and a key', () => {
    expect(
      readEnv({ VITE_SUPABASE_URL: ' https://abc.supabase.co ', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_1' }),
    ).toEqual({ ok: true, supabaseUrl: 'https://abc.supabase.co', supabaseKey: 'sb_publishable_1' })
  })

  it('lists what is missing', () => {
    expect(readEnv({})).toEqual({ ok: false, missing: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'] })
    expect(readEnv({ VITE_SUPABASE_URL: 'not-a-url', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' })).toEqual({
      ok: false,
      missing: ['VITE_SUPABASE_URL'],
    })
  })
})
