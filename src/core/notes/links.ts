/**
 * Links in notes: finding them in what you typed, showing them short, and
 * turning a pasted tracking number into the carrier's tracking page.
 *
 * Only http:// and https:// links are ever used (the database checks this
 * too), so a note can't hold a link that runs code when tapped.
 */

const URL_RE = /\bhttps?:\/\/[^\s<>"'`]+/gi
const TRAILING = /[.,;:!?)\]}]+$/

/** A cleaned-up http(s) link, or null if it isn't one. */
export function safeUrl(raw: string | null | undefined): string | null {
  const s = raw?.trim()
  if (!s || s.length > 2000) return null
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    if (!u.hostname.includes('.') || /\s/.test(s)) return null
    return u.href
  } catch {
    return null
  }
}

/** Every link in the text, in order. */
export function findUrls(text: string): string[] {
  return [...text.matchAll(URL_RE)].map((m) => m[0].replace(TRAILING, '')).filter((u) => safeUrl(u) !== null)
}

/** The text with links taken out (so "…/12/20/…" in a link isn't read as a date). */
export const withoutUrls = (text: string) =>
  text
    .replace(URL_RE, (u) => u.match(TRAILING)?.[0] ?? '')
    .replace(/[ \t]+([.,;:!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()

/** The text in pieces, so links can be shown as links. */
export function splitLinks(text: string): { text: string; url?: string }[] {
  const parts: { text: string; url?: string }[] = []
  let last = 0
  for (const m of text.matchAll(URL_RE)) {
    const url = m[0].replace(TRAILING, '')
    const start = m.index ?? 0
    if (start > last) parts.push({ text: text.slice(last, start) })
    parts.push(safeUrl(url) ? { text: url, url } : { text: url })
    last = start + url.length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

/** "ups.com", "amazon.com": what a link is, in a word. */
export function linkLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^(www|m|tools|smile)\./, '')
  } catch {
    return url
  }
}

/** The text with long links shortened to their site, for lists. */
export const shortenLinks = (text: string) =>
  text.replace(URL_RE, (u) => `🔗${linkLabel(u.replace(TRAILING, ''))}${u.match(TRAILING)?.[0] ?? ''}`)

// ---------------------------------------------------------------------------
// Packages
// ---------------------------------------------------------------------------
const CARRIER_SITES: [RegExp, string][] = [
  [/(^|\.)ups\.com$/, 'UPS'],
  [/(^|\.)usps\.com$/, 'USPS'],
  [/(^|\.)fedex\.com$/, 'FedEx'],
  [/(^|\.)dhl\.com$/, 'DHL'],
  [/(^|\.)ontrac\.com$/, 'OnTrac'],
  [/(^|\.)amazon\.com$/, 'Amazon'],
  [/(^|\.)(17track\.net|parcelsapp\.com|route\.com|aftership\.com|narvar\.com|wismo\.com)$/, 'Tracking'],
]

/** Who a tracking link belongs to ("UPS"), or null if it's not a shipping site. */
export function carrierOfUrl(url: string): string | null {
  const host = linkLabel(url)
  return CARRIER_SITES.find(([re]) => re.test(host))?.[1] ?? null
}

export type Tracking = { carrier: string; number: string; url: string }

/**
 * A tracking number in the text, with its tracking page. Long digit-only
 * numbers are only trusted when the carrier is named ("fedex 1234…"), so a
 * phone or order number isn't mistaken for one.
 */
export function findTracking(text: string): Tracking | null {
  const t = withoutUrls(text)
  const ups = t.match(/\b1Z[0-9A-Z]{16}\b/i)
  if (ups) {
    const n = ups[0].toUpperCase()
    return { carrier: 'UPS', number: n, url: `https://www.ups.com/track?tracknum=${n}` }
  }
  const usps = t.match(/\b9[2345]\d{18,20}\b/) ?? t.match(/\b[A-Z]{2}\d{9}US\b/)
  if (usps) return { carrier: 'USPS', number: usps[0], url: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${usps[0]}` }
  const amazon = t.match(/\bTBA\d{9,12}\b/i)
  if (amazon) return { carrier: 'Amazon', number: amazon[0].toUpperCase(), url: 'https://www.amazon.com/gp/css/order-history' }
  if (/\bfed ?ex\b/i.test(t)) {
    const n = t.match(/\b(\d{12}|\d{15}|\d{20})\b/)
    if (n) return { carrier: 'FedEx', number: n[1], url: `https://www.fedex.com/fedextrack/?trknbr=${n[1]}` }
  }
  if (/\bdhl\b/i.test(t)) {
    const n = t.match(/\b(\d{10})\b/)
    if (n) return { carrier: 'DHL', number: n[1], url: `https://www.dhl.com/us-en/home/tracking/tracking-express.html?submit=1&tracking-id=${n[1]}` }
  }
  return null
}
