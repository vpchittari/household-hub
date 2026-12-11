/**
 * sort-note: a Supabase Edge Function that asks Google Gemini to sort a brain-
 * dump note into a kind (to buy, to do, reminder, gift…), decide who should
 * see it, and spot dates, amounts, people and things to buy.
 *
 * Why a server function: the Gemini API key must stay secret, so it lives
 * here as a Supabase secret (GEMINI_API_KEY), never in the app.
 *
 * Settings (Supabase → Edge Functions → Secrets):
 *   GEMINI_API_KEY  required. From https://aistudio.google.com (Get API key).
 *   GEMINI_MODEL    optional. Defaults to gemini-flash-lite-latest, which has
 *                   the most generous free allowance. Any Gemini model name works.
 *
 * Only logged-in members can call it. It stores nothing: the app saves the result.
 * The app checks the answer again (src/core/notes/normalize.ts) before using it.
 *
 * This one file is all that's deployed. It uses only standard web APIs, so the
 * same code is tested in Node (sort-note.test.ts) and runs in Deno on Supabase.
 */

const DEFAULT_MODEL = 'gemini-flash-lite-latest'
const MAX_TEXT = 2000

export const SYSTEM_PROMPT = `You sort quick notes for a two-adult household's app (they also have cats).
Notes are brain dumps typed in a hurry. Reply with JSON only, matching the schema.

Fields:
- title: a short, clear summary (2 to 7 words), e.g. "Buy tissues", "Replace closet lightbulb".
- icon: one fitting emoji.
- kind, one of:
  buy (things the household needs to buy), todo (a task, including home fixes like a lightbulb),
  reminder (something to remember at a time, e.g. appointments, "period starting soon"),
  gift (a present idea for someone), money (someone owes money or is owed),
  packing (things to pack for a trip or visit),
  package (something ordered that's being delivered: tracking numbers, "arriving Thursday", "out for delivery"),
  return (something to send or take back to a store, usually by a deadline),
  thought (anything else).
- visibility: "everyone" for shared household things (buying household items, home fixes, chores);
  "me" for anything personal: gifts (the partner may be the recipient!), money, health, packing for
  oneself, private reminders and thoughts, returns. Packages are "everyone" (someone should bring them in),
  unless the package sounds like a present. When unsure, choose "me".
- event_on: the date the thing happens, as YYYY-MM-DD, or null. For a package, the delivery day; for a
  return, the last day to return it. Work out words like "this weekend"
  (the coming Saturday), "next month" (the 1st of next month), "Christmas" (Dec 25) from today's date.
- remind_on: the date a reminder banner should start, YYYY-MM-DD, or null for no banner.
  For a package, the delivery day (null if unknown). For a return, about 3 days before the deadline.
  Use about a day before for buying or packing for an event, about two weeks before for gifts,
  the day itself for appointments, the 1st for "next month". For a to-do or reminder with no date, use today.
  Plain shopping ("out of tissues"), money and thoughts with no date: null.
- amount: a money amount as a number, or null.
- person: who it's about, in the note's own words (e.g. "husband", "friend", "sibling"), or null.
- place: for a return, where to drop it off (e.g. "Whole Foods", "UPS Store"); for a package, the store
  or carrier it comes from (e.g. "Amazon", "UPS"). Otherwise null. Use the usual capitalisation.
- shopping: items to add to the shared shopping list, short names like "Tissues", "Bread". Only for
  visibility "everyone". Never put gifts here. Empty list if none.
- todos: when the note holds several separate actions, one short line each (including any purchases);
  otherwise an empty list. For a package or return: an empty list.
- For a return, a title like "Return water bottle to Amazon". Ignore links in the note; don't invent any.`

export const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    icon: { type: 'STRING' },
    kind: { type: 'STRING', enum: ['buy', 'todo', 'reminder', 'gift', 'money', 'packing', 'package', 'return', 'thought'] },
    visibility: { type: 'STRING', enum: ['me', 'everyone'] },
    event_on: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD' },
    remind_on: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD' },
    amount: { type: 'NUMBER', nullable: true },
    person: { type: 'STRING', nullable: true },
    place: { type: 'STRING', nullable: true },
    shopping: { type: 'ARRAY', items: { type: 'STRING' } },
    todos: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['title', 'icon', 'kind', 'visibility', 'event_on', 'remind_on', 'amount', 'person', 'place', 'shopping', 'todos'],
  propertyOrdering: ['title', 'icon', 'kind', 'visibility', 'event_on', 'remind_on', 'amount', 'person', 'place', 'shopping', 'todos'],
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

  // 1. Only logged-in people: ask Supabase Auth who sent this.
  const auth = req.headers.get('Authorization') ?? ''
  const supabaseUrl = env.get('SUPABASE_URL')
  const apiKey = env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? ''
  if (!auth.startsWith('Bearer ') || !supabaseUrl) return reply({ error: 'not_logged_in' }, 401)
  const who = await fetchFn(`${supabaseUrl}/auth/v1/user`, { headers: { Authorization: auth, apikey: apiKey } })
  if (!who.ok) return reply({ error: 'not_logged_in' }, 401)

  // 2. The note, and today's date on the person's phone (for "this weekend").
  let body: { text?: unknown; today?: unknown; weekday?: unknown }
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'bad_request' }, 400)
  }
  const text = typeof body.text === 'string' ? body.text.trim() : ''
  const today = typeof body.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : null
  const weekday = typeof body.weekday === 'string' ? body.weekday.slice(0, 10) : ''
  if (!text || text.length > MAX_TEXT || !today) return reply({ error: 'bad_request' }, 400)

  // 3. Ask Gemini for JSON in our shape.
  const key = env.get('GEMINI_API_KEY')
  if (!key) return reply({ error: 'not_configured' }, 503)
  const model = env.get('GEMINI_MODEL') || DEFAULT_MODEL
  const res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: `Today is ${weekday} ${today}.\nNote:\n${text}` }] }],
      generationConfig: { temperature: 0.1, responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
    }),
  })
  if (res.status === 429) return reply({ error: 'ai_busy' }, 429)
  if (!res.ok) return reply({ error: 'ai_unavailable', status: res.status }, 502)

  try {
    const data = await res.json()
    const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text
    return reply({ sort: JSON.parse(answer), model })
  } catch {
    return reply({ error: 'ai_unreadable' }, 502)
  }
}

// On Supabase (Deno), start serving. In tests (Node) there's no Deno, so nothing runs.
const deno = (globalThis as { Deno?: { serve(h: (r: Request) => Promise<Response>): void; env: Env } }).Deno
if (deno) deno.serve((req) => handle(req, deno.env))
