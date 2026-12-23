/**
 * read-receipt: a Supabase Edge Function that asks Google Gemini to read
 * photos of a receipt: the store, the day, the total and tax, and each line
 * as a clean name with its price and whether it's food, household, cat or
 * other. For a delivery or restaurant order (`kind: "order"`) only the place
 * and total (with fees and tip) matter.
 *
 * Like sort-note, it holds the Gemini key (GEMINI_API_KEY, optional
 * GEMINI_MODEL) so the app never sees it. Only logged-in members can call it.
 * It stores nothing: the app checks the answer (src/core/receipts/read.ts),
 * shows it for review, and saves it.
 *
 * Standard web APIs only, so it's tested in Node (read-receipt.test.ts) and
 * runs in Deno on Supabase.
 */

const DEFAULT_MODEL = 'gemini-flash-lite-latest'
const MAX_PHOTOS = 3
/** Per photo, as base64 (the app sends ~300 KB JPEGs). */
const MAX_PHOTO_CHARS = 4_000_000

export const SYSTEM_PROMPT = `You read photos of a receipt for a two-adult household's app (they have cats).
The photos are parts of ONE receipt, top to bottom; don't count a line twice where photos overlap.
Reply with JSON only, matching the schema.

- store: the store or restaurant name with normal capitalisation, e.g. "Trader Joe's", "Whole Foods". Not the address.
- date: the purchase date as YYYY-MM-DD, or null if you can't see it.
- total: the final amount paid (after discounts, with tax, fees and tip), as a number. null if unreadable.
- tax: total tax as a number, or null.
- tip: a tip as a number, or null.
- items: every purchased line, in order. Not subtotals, totals, tax, payments, change, savings summaries or loyalty lines.
  - raw: the line's text as printed, e.g. "ORG BABY SPINACH 5OZ".
  - name: a short, clear everyday name, e.g. "Baby spinach", "Eggs", "Paper towels", "Cat litter". No brand unless it's what people call it. No sizes.
  - quantity: how many were bought (a whole number; 1 for things sold by weight).
  - price: what was paid for the line in total, after any discount on that line. A discount printed on its own line belongs to the item above it.
  - kind: "food" (food and drink), "household" (cleaning, paper goods, toiletries, home), "cat" (litter, cat food, treats, cat supplies), or "other".
Never include card numbers, account numbers, names of people, phone numbers or barcodes anywhere.
For a delivery or restaurant order, items can be empty: store and total are what matter.`

export const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    store: { type: 'STRING', nullable: true },
    date: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD' },
    total: { type: 'NUMBER', nullable: true },
    tax: { type: 'NUMBER', nullable: true },
    tip: { type: 'NUMBER', nullable: true },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          raw: { type: 'STRING' },
          name: { type: 'STRING' },
          quantity: { type: 'INTEGER' },
          price: { type: 'NUMBER', nullable: true },
          kind: { type: 'STRING', enum: ['food', 'household', 'cat', 'other'] },
        },
        required: ['raw', 'name', 'quantity', 'price', 'kind'],
        propertyOrdering: ['raw', 'name', 'quantity', 'price', 'kind'],
      },
    },
  },
  required: ['store', 'date', 'total', 'tax', 'tip', 'items'],
  propertyOrdering: ['store', 'date', 'total', 'tax', 'tip', 'items'],
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

type Env = { get(name: string): string | undefined }

export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405)

  // 1. Only logged-in people.
  const auth = req.headers.get('Authorization') ?? ''
  const supabaseUrl = env.get('SUPABASE_URL')
  const apiKey = env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? ''
  if (!auth.startsWith('Bearer ') || !supabaseUrl) return reply({ error: 'not_logged_in' }, 401)
  const who = await fetchFn(`${supabaseUrl}/auth/v1/user`, { headers: { Authorization: auth, apikey: apiKey } })
  if (!who.ok) return reply({ error: 'not_logged_in' }, 401)

  // 2. The photos (base64 JPEGs), what kind of receipt, and today's date.
  let body: { photos?: unknown; kind?: unknown; today?: unknown }
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'bad_request' }, 400)
  }
  const photos = Array.isArray(body.photos) ? body.photos : []
  const today = typeof body.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : null
  const kind = body.kind === 'order' ? 'order' : 'groceries'
  const valid = photos.length >= 1 && photos.length <= MAX_PHOTOS && photos.every((p) => typeof p === 'string' && p.length > 100 && p.length <= MAX_PHOTO_CHARS && /^[A-Za-z0-9+/=]+$/.test(p))
  if (!valid || !today) return reply({ error: 'bad_request' }, 400)

  // 3. Ask Gemini.
  const key = env.get('GEMINI_API_KEY')
  if (!key) return reply({ error: 'not_configured' }, 503)
  const model = env.get('GEMINI_MODEL') || DEFAULT_MODEL
  const intro = kind === 'order' ? 'A delivery or restaurant order.' : 'A shopping receipt.'
  const res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [
        {
          role: 'user',
          parts: [...(photos as string[]).map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } })), { text: `${intro} Today is ${today}.` }],
        },
      ],
      generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
    }),
  })
  if (res.status === 429) return reply({ error: 'ai_busy' }, 429)
  if (!res.ok) return reply({ error: 'ai_unavailable', status: res.status }, 502)

  try {
    const data = await res.json()
    const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text
    return reply({ receipt: JSON.parse(answer), model })
  } catch {
    return reply({ error: 'ai_unreadable' }, 502)
  }
}

// On Supabase (Deno), start serving. In tests (Node) there's no Deno, so nothing runs.
const deno = (globalThis as { Deno?: { serve(h: (r: Request) => Promise<Response>): void; env: Env } }).Deno
if (deno) deno.serve((req) => handle(req, deno.env))
