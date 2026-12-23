import { supabase } from '../../lib/supabase'
import type { ReceiptLine, ReceiptLineKind } from '../../lib/database.types'
import { ymd } from '../meals/plan'

/**
 * Reading a receipt: send the photos to the read-receipt function (Gemini),
 * then check everything it says before the app uses it.
 */

export type Receipt = {
  store: string | null
  /** 'YYYY-MM-DD' */
  date: string
  total: number | null
  tax: number | null
  tip: number | null
  items: ReceiptLine[]
}

const KINDS: ReceiptLineKind[] = ['food', 'household', 'cat', 'other']
const cents = (n: number) => Math.round(n * 100) / 100 + 0 // + 0 turns -0 into 0
const amount = (v: unknown, max = 100000): number | null => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < max ? cents(v) : null)
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
/** Card or account numbers, even if Gemini slips one in. */
const CARD = /(\*{2,}|x{3,}|#)\s*\d{3,}|\b\d{12,19}\b/i

/**
 * Gemini's answer, checked: amounts are numbers, the day is real and not in
 * the future (else today), names are short, nothing looks like a card number.
 */
export function normalizeReceipt(raw: unknown, today: string): Receipt {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const date = typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && !Number.isNaN(Date.parse(r.date)) && r.date <= today && r.date >= '2000-01-01' ? r.date : today
  const items: ReceiptLine[] = (Array.isArray(r.items) ? r.items : [])
    .slice(0, 150)
    .map((i) => {
      const line = (i && typeof i === 'object' ? i : {}) as Record<string, unknown>
      const rawText = text(line.raw, 80)
      const name = text(line.name, 60) || rawText
      const quantity = typeof line.quantity === 'number' && Number.isInteger(line.quantity) && line.quantity >= 1 ? Math.min(99, line.quantity) : 1
      const kind = KINDS.includes(line.kind as ReceiptLineKind) ? (line.kind as ReceiptLineKind) : 'other'
      return { name: name.charAt(0).toUpperCase() + name.slice(1), raw: rawText, quantity, price: amount(line.price, 10000), kind }
    })
    .filter((i) => i.name && !CARD.test(i.name) && !CARD.test(i.raw))
  const store = text(r.store, 80)
  return {
    store: store && !CARD.test(store) ? store : null,
    date,
    total: (() => {
      const t = amount(r.total)
      return t !== null && t >= 0 ? t : null
    })(),
    tax: (() => {
      const t = amount(r.tax, 10000)
      return t !== null && t >= 0 ? t : null
    })(),
    tip: (() => {
      const t = amount(r.tip, 10000)
      return t !== null && t >= 0 ? t : null
    })(),
    items,
  }
}

/** Do the lines (plus tax) add up to the total? Within 5 cents, or 1% for long receipts. */
export function sumCheck(r: Pick<Receipt, 'items' | 'tax' | 'tip' | 'total'>): { lines: number; ok: boolean; diff: number } | null {
  if (r.total === null || r.items.length === 0 || r.items.some((i) => i.price === null)) return null
  const lines = cents(r.items.reduce((n, i) => n + (i.price ?? 0), 0))
  const diff = cents(r.total - lines - (r.tax ?? 0) - (r.tip ?? 0))
  return { lines, diff, ok: Math.abs(diff) <= Math.max(0.05, r.total * 0.01) }
}

/** What each kind of line adds up to, plus tax: for a trip's breakdown. */
export function breakdown(items: ReceiptLine[], tax: number | null) {
  const sum = (k: ReceiptLineKind) => cents(items.filter((i) => i.kind === k).reduce((n, i) => n + (i.price ?? 0), 0))
  return [
    { key: 'food', label: 'Groceries', amount: sum('food') },
    { key: 'household', label: 'Household', amount: sum('household') },
    { key: 'cat', label: 'Cats', amount: sum('cat') },
    { key: 'other', label: 'Other', amount: sum('other') },
    { key: 'tax', label: 'Tax', amount: tax ?? 0 },
  ].filter((p) => p.amount !== 0)
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

const PROBLEMS: Record<string, string> = {
  ai_busy: 'Gemini is busy right now. Try again in a minute, or type it in.',
  not_configured: "Receipt scanning isn't set up yet (the Gemini key is missing). See docs/setup.md step 9.",
  ai_unreadable: "Gemini couldn't read that. Try a clearer, flatter photo.",
}

/** Send the photos to Gemini. `order` = a delivery or restaurant receipt. */
export async function readReceipt(photos: Blob[], kind: 'groceries' | 'order' = 'groceries', now = new Date()): Promise<Receipt> {
  const today = ymd(now)
  const { data, error } = await supabase.functions.invoke('read-receipt', { body: { photos: await Promise.all(photos.map(toBase64)), kind, today } })
  if (error) {
    let code = ''
    try {
      code = (await (error as { context?: Response }).context?.json())?.error ?? ''
    } catch {
      // not JSON: fall through
    }
    throw new Error(PROBLEMS[code] ?? "Couldn't read the receipt. Check your connection and try again, or type it in.")
  }
  return normalizeReceipt(data?.receipt, today)
}
