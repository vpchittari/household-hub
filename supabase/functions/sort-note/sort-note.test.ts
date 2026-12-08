// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { handle } from './index'

const env = (vars: Record<string, string>) => ({ get: (k: string) => vars[k] })
const ENV = env({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', GEMINI_API_KEY: 'secret' })
const post = (body: unknown, token = 'Bearer user-token') =>
  new Request('https://x.supabase.co/functions/v1/sort-note', {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

function fakeFetch(gemini: { status: number; body?: unknown }, loggedIn = true) {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url)
    if (u.endsWith('/auth/v1/user')) return new Response('{}', { status: loggedIn ? 200 : 401 })
    if (u.includes('generativelanguage.googleapis.com')) {
      expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe('secret')
      return new Response(JSON.stringify(gemini.body ?? {}), { status: gemini.status })
    }
    throw new Error('unexpected ' + u)
  })
}

describe('sort-note function', () => {
  const sorted = { title: 'Buy tissues', kind: 'buy' }
  const geminiOk = { status: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(sorted) }] } }] } }

  it("returns Gemini's sorting for a logged-in member", async () => {
    const f = fakeFetch(geminiOk)
    const res = await handle(post({ text: 'out of tissues', today: '2026-12-08', weekday: 'Tuesday' }), ENV, f)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ sort: sorted, model: 'gemini-flash-lite-latest' })
    const geminiCall = f.mock.calls.find(([u]) => String(u).includes('generativelanguage'))!
    expect(JSON.parse(String(geminiCall[1]!.body)).contents[0].parts[0].text).toContain('Today is Tuesday 2026-12-08.')
  })

  it('uses the model named in GEMINI_MODEL', async () => {
    const f = fakeFetch(geminiOk)
    await handle(post({ text: 'x', today: '2026-12-08' }), env({ SUPABASE_URL: 'https://x', GEMINI_API_KEY: 'secret', GEMINI_MODEL: 'some-model' }), f)
    expect(f.mock.calls.some(([u]) => String(u).includes('/models/some-model:generateContent'))).toBe(true)
  })

  it('refuses people who are not logged in', async () => {
    expect((await handle(post({ text: 'x', today: '2026-12-08' }), ENV, fakeFetch(geminiOk, false))).status).toBe(401)
    expect((await handle(post({ text: 'x', today: '2026-12-08' }, ''), ENV, fakeFetch(geminiOk))).status).toBe(401)
  })

  it('rejects empty or huge notes and missing dates', async () => {
    const f = fakeFetch(geminiOk)
    expect((await handle(post({ text: '  ', today: '2026-12-08' }), ENV, f)).status).toBe(400)
    expect((await handle(post({ text: 'x'.repeat(2001), today: '2026-12-08' }), ENV, f)).status).toBe(400)
    expect((await handle(post({ text: 'x' }), ENV, f)).status).toBe(400)
  })

  it('says so when the key is missing or Gemini is busy or broken', async () => {
    expect((await handle(post({ text: 'x', today: '2026-12-08' }), env({ SUPABASE_URL: 'https://x' }), fakeFetch(geminiOk))).status).toBe(503)
    expect((await handle(post({ text: 'x', today: '2026-12-08' }), ENV, fakeFetch({ status: 429 }))).status).toBe(429)
    expect((await handle(post({ text: 'x', today: '2026-12-08' }), ENV, fakeFetch({ status: 500 }))).status).toBe(502)
    expect((await handle(post({ text: 'x', today: '2026-12-08' }), ENV, fakeFetch({ status: 200, body: { candidates: [] } }))).status).toBe(502)
  })

  it('answers the browser pre-flight check', async () => {
    const res = await handle(new Request('https://x/', { method: 'OPTIONS' }), ENV, fakeFetch(geminiOk))
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*')
  })
})
