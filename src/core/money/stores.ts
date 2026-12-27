/**
 * Turning statement text into a store: "TJ'S MAX #0412 PHILADELPHIA PA" →
 * TJMaxx, "DD *DOORDASH RISINGSUN" → Risingsun via DoorDash. No React, no
 * storage. The household's store list lives in the money_stores table; the
 * Money app fills it with DEFAULT_STORES the first time.
 */

export type Store = {
  id?: string
  name: string
  /** Spellings on statements. Matched ignoring case, spaces, dots and apostrophes. */
  aliases: string[]
  /** Usual category, or null. */
  category: string | null
  /** Always ask what each purchase was (Venmo, Wawa, PayPal). */
  ask: boolean
  /** Show on the Overview's "Stores I'm watching". */
  watch: boolean
}

const s = (name: string, category: string | null, aliases: string[] = [], o: Partial<Store> = {}): Store => ({ name, aliases: [name, ...aliases], category, ask: false, watch: false, ...o })

/** Your usual stores, with the spellings statements use. */
export const DEFAULT_STORES: Store[] = [
  s('Amazon', 'Shopping', ['AMAZON MKTPL', 'AMZN', 'AMAZON.COM', 'AMAZON MARKETPLACE', 'AMZN MKTP']),
  s('Costco', 'Groceries', ['COSTCO WHSE']),
  s('TJMaxx', 'Thrifting', ['TJ MAXX', 'T.J. MAXX', "TJ'S MAX", 'TJ MAX'], { watch: true }),
  s('HomeGoods', 'Thrifting', ['HOME GOODS'], { watch: true }),
  s('Giant', 'Groceries', ['GIANT FOOD', 'GIANT FOODS']),
  s('Target', 'Target', ['TARGET.COM']),
  s('Walmart', 'Shopping', ['WAL-MART', 'WM SUPERCENTER', 'WALMART.COM']),
  s('Apple', 'Subscriptions', ['APPLE.COM/BILL', 'APPLE.COM']),
  s('DoorDash', 'Food Delivery', ['DOORDASH']),
  s('UberEats', 'Food Delivery', ['UBER EATS', 'UBER *EATS']),
  s('Uber', 'Rides', ['UBER TRIP', 'UBER *TRIP']),
  s('Lyft', 'Rides'),
  s('DollarTree', 'Household', ['DOLLAR TREE', 'DOLLAR-TREE']),
  s('Goodwill', 'Thrifting'),
  s('Worthwhile', 'Thrifting'),
  s('2A', null),
  s('Wawa', null, [], { ask: true }),
  s('Dunkin', 'Dining', ["DUNKIN'", 'DUNKIN DONUTS']),
  s('Walgreens', 'Health Care'),
  s('CVS', 'Health Care', ['CVS/PHARMACY']),
  s('EscapeRoom', 'Entertainment', ['ESCAPE ROOM']),
  s('Wegmans', 'Groceries'),
  s('Ulta', 'Shopping', ['ULTA BEAUTY']),
  s('Sephora', 'Shopping'),
  s('TraderJoes', 'Groceries', ["TRADER JOE'S", 'TRADER JOE']),
  s('Acme', 'Groceries', ['ACME MARKETS']),
  s('ChickfilA', 'Dining', ['CHICK-FIL-A', 'CHICK FIL A']),
  s('Wendys', 'Dining', ["WENDY'S"]),
  s('Venmo', null, [], { ask: true }),
  s('Zelle', null, [], { ask: true }),
  s('PayPal', null, [], { ask: true }),
]

/** Upper case, no dots or apostrophes, anything else between words becomes one space. */
export const norm = (text: string) =>
  text
    .toUpperCase()
    .replace(/['’.]/g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()

/**
 * Does `alias` appear in `text`? As whole words ("CVS" in "CVS PHARMACY" but
 * not in "ACVSX"), or, for aliases of 5+ letters, ignoring spaces too
 * ("TJ MAXX" in "TJMAXX").
 */
export function hasAlias(text: string, alias: string): boolean {
  const t = norm(text)
  const a = norm(alias)
  if (!a) return false
  if (` ${t} `.includes(` ${a} `)) return true
  const tight = a.replace(/ /g, '')
  return tight.length >= 5 && t.replace(/ /g, '').includes(tight)
}

/** The store a text matches; the longest matching alias wins ("UBER EATS" over "UBER"). */
export function matchStore(text: string, stores: Store[]): Store | null {
  let best: Store | null = null
  let bestLength = 0
  for (const store of stores) {
    for (const alias of store.aliases) {
      const length = norm(alias).length
      if (length > bestLength && hasAlias(text, alias)) {
        best = store
        bestLength = length
      }
    }
  }
  return best
}

/** Apps that pay a place for you. The place comes after the prefix. */
const VIAS: { re: RegExp; via: string; category: string | null }[] = [
  { re: /^(DD\s*\*\s*DOORDASH|DOORDASH\s*\*)\s*/i, via: 'DoorDash', category: 'Food Delivery' },
  { re: /^GRUBHUB\s*\*\s*/i, via: 'Grubhub', category: 'Food Delivery' },
  { re: /^TST\s*\*\s*/i, via: 'Toast', category: 'Dining' },
  { re: /^SQ\s*\*\s*/i, via: 'Square', category: null },
  { re: /^(PAYPAL\s*\*|PP\s*\*)\s*/i, via: 'PayPal', category: null },
]

/** "PAYPAL *STEAM GAMES" → { via: 'PayPal', rest: 'STEAM GAMES' }. */
export function splitVia(raw: string): { via: string | null; rest: string; viaCategory: string | null } {
  for (const v of VIAS) {
    const m = raw.match(v.re)
    if (m) {
      const rest = raw.slice(m[0].length).trim()
      // "DOORDASH*DASHPASS" or a bare prefix: the app itself is the store.
      return { via: rest ? v.via : null, rest: rest || v.via, viaCategory: v.category }
    }
  }
  return { via: null, rest: raw, viaCategory: null }
}

const STATES = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '))

/** A readable name from statement text: "BAWARCHI INDIAN - MA" → "Bawarchi Indian", "WAWA 8113 PHILADELPHIA" → "Wawa". */
export function cleanName(text: string): string {
  const words = text
    .replace(/[#*].*$/, (m) => (m.startsWith('*') ? ` ${m.slice(1)}` : ''))
    .replace(/^(OFFER|AMEX OFFER|CREDIT)\s*:\s*/i, '')
    // "al.Nord" → "al Nord", but keep "Amazon.com".
    .replace(/\.(?!com\b)/gi, ' ')
    .replace(/:/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean)
  const kept: string[] = []
  for (const w of words) {
    if (/\d{3,}/.test(w)) break // store numbers; anything after is usually the town
    if (/^(?=.*\d)(?=.*[a-z])[a-z\d]{6,}$/i.test(w)) break // order codes like 2M9S65NH3
    kept.push(w)
  }
  while (kept.length > 1 && STATES.has(kept.at(-1)!.toUpperCase())) kept.pop()
  const name = (kept.length ? kept : words)
    .slice(0, 4)
    .join(' ')
    .toLowerCase()
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase())
  return name || text.trim()
}
