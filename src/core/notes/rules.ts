import { addDays, max, parseISO } from 'date-fns'
import type { NoteKind, NoteVisibility } from '../../lib/database.types'
import { findDate, ymd } from './dates'
import { kindOf, type NoteSort } from './kinds'
import { carrierOfUrl, findTracking, findUrls, withoutUrls } from './links'

/**
 * Sorting on the phone: instant, free, works offline. It reads keywords
 * ("buy", "out of", "owes", "pack", "replace", "Christmas") and dates. Gemini
 * does better with messy sentences (see `sort-note` in supabase/functions);
 * this is the quick first guess and the fallback.
 */

const MONEY = /\$\s?\d|\b\d+\s?(dollars|bucks)\b|\bowes?\b|\bowed\b|\bpay (me |you |him |her |them )?back\b|\bvenmo\b|\bzelle\b|\blent\b|\bborrowed\b/
export const GIFT = /\b(christmas|xmas|birthday|anniversary|gift|present|valentine'?s?|stocking stuffer)\b/
const PACKING = /\bpack(ing)?\b|\bsuitcase\b|\bcarry-?on\b/
const BUY = /\bbuy\b|\bout of\b|\bran out\b|\brunning (low|out)\b|\bneed more\b|\bget more\b|\blast one\b|\bpick up\b|\brestock\b|\bgrocer/
const TODO =
  /\b(replace|fix|repair|clean|call|email|text|schedule|book|return|cancel|pay|tell|ask|send|order|renew|wash|sign|submit|reply|need to|have to|don'?t forget|remember to)\b|\bis (out|broken|leaking)\b|\bbroken\b/
const REMINDER = /\bremind|\bperiod\b|\bappointment\b|\bdentist\b|\bdoctor\b|\bmeeting\b|\bstarting soon\b|\bdue\b|\bdeadline\b/
/** Something being delivered. */
const PACKAGE = /\b(package|parcel|out for delivery|in transit|shipped|tracking( number)?)\b/
const ORDERED = /\b(ordered|amazon|shipment)\b/
const ARRIVING = /\b(arriv(e|es|ing)|deliver(y|ed|ing|s)?|ships|shipping|coming)\b/
/** Something to send back. ("Return his call" isn't one.) */
const RETURN = /\b(return(ing)?|refund|send (it )?back|exchange)\b(?! (his|her|their|my|your|the) (call|text|email|message))/

/** Stores and drop-off spots, as they're usually written. */
const PLACES = [
  'Whole Foods', "Kohl's", 'The UPS Store', 'UPS Store', 'UPS', 'FedEx', 'USPS', 'Post Office', 'DHL', 'Staples',
  'Amazon Locker', 'Amazon Hub', 'Amazon', 'Happy Returns', 'Target', 'Walmart', 'Costco', 'Best Buy', 'Home Depot',
  "Lowe's", 'Ulta', 'Sephora', 'IKEA', "Macy's", 'Nordstrom', 'Old Navy', 'Gap', 'Etsy', 'eBay', 'Wayfair', 'Chewy',
  'Apple', 'Nike', 'Zara', 'H&M', 'Uniqlo', 'Trader Joe\'s', 'CVS', 'Walgreens', 'TJ Maxx', 'Marshalls', 'Temu', 'Shein',
]
const placeRe = (name: string) => new RegExp(`\\b${name.toLowerCase().replace(/'/g, "'?").replace(/[&.]/g, '\\$&').replace(/ /g, '\\s+')}\\b`, 'i')
const PLACE_RES = PLACES.map((name) => [name, placeRe(name)] as const)

/** The first known store or drop-off named in the text. */
function findPlace(text: string, prefix = ''): string | null {
  for (const [name, re] of PLACE_RES) {
    const m = text.match(prefix ? new RegExp(`${prefix}\\s+(?:the\\s+)?${re.source}`, 'i') : re)
    if (m) return name
  }
  return null
}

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
  if (!event) return kind === 'todo' || kind === 'reminder' || kind === 'return' ? ymd(today) : null
  const lead = vague ? 0 : kindOf(kind).leadDays
  return ymd(max([today, addDays(event, -lead)]))
}

export function sortWithRules(text: string, now: Date): NoteSort {
  // Links are kept aside, so "…/12/20/…" in a link isn't read as a date.
  const plain = withoutUrls(text)
  const t = plain.toLowerCase()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const url = findUrls(text)[0] ?? null
  const tracking = findTracking(text)
  const carrier = tracking?.carrier ?? (url ? carrierOfUrl(url) : null)
  let found = findDate(plain, now)
  if (!found && /\bout for delivery\b/.test(t)) found = { date: today, vague: false }

  let kind: NoteKind = 'thought'
  if (RETURN.test(t)) kind = 'return'
  else if (tracking || (carrier && carrier !== 'Amazon') || PACKAGE.test(t) || (ORDERED.test(t) && ARRIVING.test(t))) kind = 'package'
  else if (MONEY.test(t)) kind = 'money'
  else if (GIFT.test(t) && /\b(buy|get|likes?|loves?|wants?|idea)\b/.test(t)) kind = 'gift'
  else if (PACKING.test(t)) kind = 'packing'
  else if (BUY.test(t)) kind = 'buy'
  else if (TODO.test(t)) kind = 'todo'
  else if (found || REMINDER.test(t)) kind = 'reminder'

  let visibility: NoteVisibility = kindOf(kind).visibility
  if (kind === 'todo' && HOUSEHOLD.test(t)) visibility = 'everyone'
  // A package that's a present stays a surprise.
  if (kind === 'package' && GIFT.test(t)) visibility = 'me'

  let place: string | null = null
  if (kind === 'return') {
    place =
      findPlace(plain, '(?:at|drop(?:ped)?\\s+off\\s+at|via)') ??
      plain.match(/\bat\s+(?:the\s+)?([A-Z][\w'&]*(?:\s+[A-Z][\w'&]*){0,3})/)?.[1] ??
      null
  }
  if (kind === 'package') place = findPlace(plain) ?? carrier

  const shopping = kind === 'buy' || kind === 'todo' ? findShopping(plain) : []
  const amountMatch = t.match(/\$\s?(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\s?(?:dollars|bucks)\b/)
  const person = plain.match(PERSON)?.[1]?.toLowerCase() ?? plain.match(/\b([A-Z][a-z]+) (?:owes|owed|lent)\b/)?.[1] ?? null
  const event = found?.date ?? null

  return {
    title: titleFor(kind, plain, place, carrier),
    icon: kind === 'package' || kind === 'return' ? kindOf(kind).icon : (ICONS.find(([re]) => re.test(t))?.[1] ?? kindOf(kind).icon),
    kind,
    visibility,
    event_on: event ? ymd(event) : null,
    remind_on: remindDate(kind, event, found?.vague ?? false, today),
    amount: amountMatch ? Number(amountMatch[1] ?? amountMatch[2]) : null,
    person,
    url: url ?? tracking?.url ?? null,
    place,
    shopping: visibility === 'everyone' ? shopping : [],
    todos: kind === 'package' || kind === 'return' ? [] : findTodos(plain),
  }
}

/** "Return water bottle", "UPS package", or the note's first sentence. */
function titleFor(kind: NoteKind, plain: string, place: string | null, carrier: string | null): string {
  if (kind === 'return') {
    const what = plain.match(/\breturn(?:ing)?\s+(?:the\s+|my\s+|a\s+|an\s+|this\s+)?(.+?)(?=\s+(?:to|for|at|by|before|due|from|on|in|via)\b|[.,;!?\n]|\s+-\s|$)/i)?.[1]
    if (what && what.split(/\s+/).length <= 5) {
      const store = findPlace(plain, '(?:to|for|from)')
      return cap(`Return ${what}${store && store !== place ? ` to ${store}` : ''}`)
    }
  }
  if (kind === 'package') {
    const rest = plain.replace(/\b(1Z[0-9A-Z]{16}|9[2345]\d{18,20}|[A-Z]{2}\d{9}US|TBA\d{9,12}|\d{10,22})\b/gi, '').replace(/\b(tracking( number)?|track|#)\b:?/gi, '').trim()
    if (rest.replace(/[^a-z]/gi, '').length < 3) return `${carrier ?? 'A'} package`
  }
  return makeTitle(plain || 'Link')
}

/** Parse a 'YYYY-MM-DD' safely. */
export const day = (s: string) => parseISO(s)
