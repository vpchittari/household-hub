import { addDays, max, parseISO } from 'date-fns'
import type { NoteKind, NoteVisibility } from '../../lib/database.types'
import { findDate, ymd } from './dates'
import { kindOf, type NoteSort } from './kinds'

/**
 * Sorting on the phone: instant, free, works offline. It reads keywords
 * ("buy", "out of", "owes", "pack", "replace", "Christmas") and dates. Gemini
 * does better with messy sentences (see `sort-note` in supabase/functions);
 * this is the quick first guess and the fallback.
 */

const MONEY = /\$\s?\d|\b\d+\s?(dollars|bucks)\b|\bowes?\b|\bowed\b|\bpay (me |you |him |her |them )?back\b|\bvenmo\b|\bzelle\b|\blent\b|\bborrowed\b/
const GIFT = /\b(christmas|xmas|birthday|anniversary|gift|present|valentine'?s?|stocking stuffer)\b/
const PACKING = /\bpack(ing)?\b|\bsuitcase\b|\bcarry-?on\b/
const BUY = /\bbuy\b|\bout of\b|\bran out\b|\brunning (low|out)\b|\bneed more\b|\bget more\b|\blast one\b|\bpick up\b|\brestock\b|\bgrocer/
const TODO =
  /\b(replace|fix|repair|clean|call|email|text|schedule|book|return|cancel|pay|tell|ask|send|order|renew|wash|sign|submit|reply|need to|have to|don'?t forget|remember to)\b|\bis (out|broken|leaking)\b|\bbroken\b/
const REMINDER = /\bremind|\bperiod\b|\bappointment\b|\bdentist\b|\bdoctor\b|\bmeeting\b|\bstarting soon\b|\bdue\b|\bdeadline\b/
/** Things about the home, so a to-do is for everyone. */
const HOUSEHOLD =
  /\b(light ?bulb|bulb|light|lamp|trash|garbage|recycling|dishwasher|dishes|sink|toilet|fridge|freezer|oven|stove|door|lock|filter|batter(y|ies)|smoke|plant|lawn|car|wi-?fi|router|closet|shower|leak|laundry|vacuum|heater|ac|thermostat|mail|package|litter)\b/

const ICONS: [RegExp, string][] = [
  [/light ?bulb|\bbulb\b|\blamp\b/, '💡'],
  [/\bperiod\b/, '🌸'],
  [/\b(dentist|doctor|appointment)\b/, '🩺'],
  [/\bbirthday\b/, '🎂'],
  [/\b(christmas|xmas)\b/, '🎄'],
  [/\btissue/, '🧻'],
  [/\bbread\b|french toast/, '🍞'],
  [/\b(controller|game)\b/, '🎮'],
  [/\btoothbrush\b/, '🪥'],
  [/\b(visit|visiting|coming)\b/, '🏡'],
  [/\b(fix|repair|replace|broken|leak)\b/, '🔧'],
  [/\b(call|phone)\b/, '📞'],
  [/\bcat|litter\b/, '🐱'],
]

const PERSON =
  /\b(?:my\s+)?(husband|wife|partner|boyfriend|girlfriend|friend|sister|brother|sibling|mom|mum|dad|mother|father|in-laws?|grandma|grandpa|aunt|uncle|cousin|neighbou?r|boss|coworker)\b/i

const STOP = '(?=\\s+(?:for|and|also|because|before|this|next|tomorrow|today|so|since|at|from|when)\\b|[.,;!?\\n]|\\s+-\\s|$)'
const BUY_ITEM = [
  new RegExp(`\\bbuy (?:more |some |a |an |new |extra |another )?(.+?)${STOP}`, 'gi'),
  new RegExp(`\\b(?:out of|ran out of|running low on|running out of|need more|get more|pick up|restock)\\s+(?:some |more |the )?(.+?)${STOP}`, 'gi'),
]

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Items to buy named in the note: "buy bread", "out of tissues". */
export function findShopping(text: string): string[] {
  const found: string[] = []
  for (const re of BUY_ITEM) {
    for (const m of text.matchAll(re)) {
      const item = m[1].trim().replace(/^the /i, '')
      // Skip vague ones: "buy it later", "get more stuff".
      if (item && item.split(/\s+/).length <= 4 && !/^(it|this|that|them|these|those|one|stuff|things?|something)\b/i.test(item)) found.push(cap(item))
    }
  }
  return [...new Set(found)]
}

/** Separate things to do, when a note has several sentences with actions. */
function findTodos(text: string): string[] {
  const parts = text
    .split(/(?:[.;!?\n]|\s+-\s+|\balso\b)/i)
    .map((s) => s.trim().replace(/^(also|and|then)\s+/i, ''))
    .filter((s) => s.length > 2 && (TODO.test(s.toLowerCase()) || BUY.test(s.toLowerCase())))
  return parts.length >= 2 ? parts.map(cap) : []
}

function makeTitle(text: string): string {
  const first = text.trim().split(/(?<=[.!?])\s|\n|\s+-\s+/)[0].replace(/[.!?]+$/, '')
  if (first.length <= 60) return cap(first)
  return cap(first.slice(0, 57).replace(/\s+\S*$/, '')) + '…'
}

/** Remind a few days before something, never before today. */
export function remindDate(kind: NoteKind, event: Date | null, vague: boolean, today: Date): string | null {
  if (!event) return kind === 'todo' || kind === 'reminder' ? ymd(today) : null
  const lead = vague ? 0 : kindOf(kind).leadDays
  return ymd(max([today, addDays(event, -lead)]))
}

export function sortWithRules(text: string, now: Date): NoteSort {
  const t = text.toLowerCase()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const found = findDate(text, now)

  let kind: NoteKind = 'thought'
  if (MONEY.test(t)) kind = 'money'
  else if (GIFT.test(t) && /\b(buy|get|likes?|loves?|wants?|idea)\b/.test(t)) kind = 'gift'
  else if (PACKING.test(t)) kind = 'packing'
  else if (BUY.test(t)) kind = 'buy'
  else if (TODO.test(t)) kind = 'todo'
  else if (found || REMINDER.test(t)) kind = 'reminder'

  let visibility: NoteVisibility = kindOf(kind).visibility
  if (kind === 'todo' && HOUSEHOLD.test(t)) visibility = 'everyone'

  const shopping = kind === 'buy' || kind === 'todo' ? findShopping(text) : []
  const amountMatch = t.match(/\$\s?(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\s?(?:dollars|bucks)\b/)
  const person = text.match(PERSON)?.[1]?.toLowerCase() ?? text.match(/\b([A-Z][a-z]+) (?:owes|owed|lent)\b/)?.[1] ?? null

  return {
    title: makeTitle(text),
    icon: ICONS.find(([re]) => re.test(t))?.[1] ?? kindOf(kind).icon,
    kind,
    visibility,
    event_on: found ? ymd(found.date) : null,
    remind_on: remindDate(kind, found?.date ?? null, found?.vague ?? false, today),
    amount: amountMatch ? Number(amountMatch[1] ?? amountMatch[2]) : null,
    person,
    shopping: visibility === 'everyone' ? shopping : [],
    todos: findTodos(text),
  }
}

/** Parse a 'YYYY-MM-DD' safely. */
export const day = (s: string) => parseISO(s)
