// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { handle } from './index'

const env = (vars: Record<string, string>) => ({ get: (k: string) => vars[k] })
const ENV = env({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', GEMINI_API_KEY: 'secret' })
const PHOTO = 'A'.repeat(400)
const post = (body: unknown, token = 'Bearer user-token') =>
  new Request('https://x.supabase.co/functions/v1/read-receipt', {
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

describe('read-receipt function', () => {
  const receipt = { store: "Trader Joe's", date: '2026-12-23', total: 47.19, tax: 0.98, tip: null, items: [] }
  const geminiOk = { status: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(receipt) }] } }] } }

  it('sends every photo to Gemini and returns what it read', async () => {
    const f = fakeFetch(geminiOk)
    const res = await handle(post({ photos: [PHOTO, PHOTO], today: '2026-12-23' }), ENV, f)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ receipt, model: 'gemini-flash-lite-latest' })
    const sent = JSON.parse(String(f.mock.calls.find(([u]) => String(u).includes('generativelanguage'))![1]!.body))
    const parts = sent.contents[0].parts
    expect(parts.filter((p: { inlineData?: unknown }) => p.inlineData)).toHaveLength(2)
    expect(parts.at(-1).text).toBe('A shopping receipt. Today is 2026-12-23.')
    expect(sent.systemInstruction.parts[0].text).toContain('Never include card numbers')
  })

  it('says when it is a delivery or restaurant order', async () => {
    const f = fakeFetch(geminiOk)
    await handle(post({ photos: [PHOTO], kind: 'order', today: '2026-12-23' }), ENV, f)
    const sent = JSON.parse(String(f.mock.calls.find(([u]) => String(u).includes('generativelanguage'))![1]!.body))
    expect(sent.contents[0].parts.at(-1).text).toContain('A delivery or restaurant order.')
  })

  it('refuses people who are not logged in', async () => {
    expect((await handle(post({ photos: [PHOTO], today: '2026-12-23' }), ENV, fakeFetch(geminiOk, false))).status).toBe(401)
    expect((await handle(post({ photos: [PHOTO], today: '2026-12-23' }, ''), ENV, fakeFetch(geminiOk))).status).toBe(401)
  })

  it('rejects no photos, too many, things that are not photos, and missing dates', async () => {
    const f = fakeFetch(geminiOk)
    expect((await handle(post({ photos: [], today: '2026-12-23' }), ENV, f)).status).toBe(400)
    expect((await handle(post({ photos: [PHOTO, PHOTO, PHOTO, PHOTO], today: '2026-12-23' }), ENV, f)).status).toBe(400)
    expect((await handle(post({ photos: ['<script>'.repeat(30)], today: '2026-12-23' }), ENV, f)).status).toBe(400)
    expect((await handle(post({ photos: [PHOTO] }), ENV, f)).status).toBe(400)
  })

  it('says so when the key is missing or Gemini is busy or broken', async () => {
    const body = { photos: [PHOTO], today: '2026-12-23' }
    expect((await handle(post(body), env({ SUPABASE_URL: 'https://x' }), fakeFetch(geminiOk))).status).toBe(503)
    expect((await handle(post(body), ENV, fakeFetch({ status: 429 }))).status).toBe(429)
    expect((await handle(post(body), ENV, fakeFetch({ status: 500 }))).status).toBe(502)
    expect((await handle(post(body), ENV, fakeFetch({ status: 200, body: { candidates: [] } }))).status).toBe(502)
  })
})
