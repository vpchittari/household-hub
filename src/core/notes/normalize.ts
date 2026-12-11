import { addYears, differenceInCalendarDays, isValid, parseISO } from 'date-fns'
import { ymd } from './dates'
import { isKind, type NoteSort } from './kinds'
import { GIFT, sortWithRules } from './rules'

/**
 * Gemini's answer is checked field by field before it's used: anything
 * missing or odd falls back to the phone's own guess. Two safety rules always
 * hold, whatever the AI says:
 * - gift ideas are private (so a present stays a surprise);
 * - private notes never add to the shared shopping list (their "buy" items
 *   become to-dos inside the note instead);
 * - links come only from the note itself (a tracking number or a pasted
 *   link), never from the AI, so it can't make one up.
 */

/** Kinds the phone spots reliably (a tracking number, "return…"), which a vaguer AI answer doesn't override. */
const KEEP_IF_VAGUE = new Set(['package', 'return'])
const VAGUE = new Set(['reminder', 'todo', 'thought', 'buy'])
export function normalizeSort(raw: unknown, text: string, now: Date): NoteSort {
  const fallback = sortWithRules(text, now)
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  const str = (v: unknown, maxLen: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, maxLen) : null)
  const list = (v: unknown) =>
    Array.isArray(v) ? [...new Set(v.map((x) => str(x, 80)).filter((x): x is string => !!x))].slice(0, 10) : []
  const date = (v: unknown, earliest: Date) => {
    const s = str(v, 10)
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
    const d = parseISO(s)
    if (!isValid(d) || d > addYears(today, 3) || differenceInCalendarDays(d, earliest) < 0) return null
    return ymd(d)
  }

  let kind = isKind(r.kind) ? r.kind : fallback.kind
  if (KEEP_IF_VAGUE.has(fallback.kind) && VAGUE.has(kind)) kind = fallback.kind
  let visibility = r.visibility === 'me' || r.visibility === 'everyone' ? r.visibility : fallback.visibility
  if (kind === 'gift') visibility = 'me'
  if (kind === 'package' && GIFT.test(text.toLowerCase())) visibility = 'me'

  const event_on = date(r.event_on, addYears(today, -1))
  let remind_on = 'remind_on' in r ? date(r.remind_on, addYears(today, -1)) : fallback.remind_on
  // A package's banner is its delivery day; until then it's "on the way".
  if (kind === 'package') remind_on = event_on
  if (remind_on && remind_on < ymd(today)) remind_on = ymd(today)

  let shopping = list(r.shopping)
  let todos = list(r.todos)
  if (visibility === 'me' && shopping.length) {
    todos = [...shopping.map((s) => `Buy ${s.charAt(0).toLowerCase()}${s.slice(1)}`), ...todos]
    shopping = []
  }

  const amount = typeof r.amount === 'number' && Number.isFinite(r.amount) && r.amount >= 0 && r.amount < 1e7 ? Math.round(r.amount * 100) / 100 : null

  return {
    title: str(r.title, 80) ?? fallback.title,
    icon: str(r.icon, 16) ?? fallback.icon,
    kind,
    visibility,
    event_on,
    remind_on,
    amount,
    person: str(r.person, 60),
    url: fallback.url,
    place: str(r.place, 60) ?? fallback.place,
    shopping,
    todos,
  }
}
