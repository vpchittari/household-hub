import { differenceInCalendarDays } from 'date-fns'
import type { PetSupply } from '../../lib/database.types'

/** Supplies are good, low (on the last one: time to buy), or out. */
export type SupplyLevel = 'good' | 'low' | 'out'

export function supplyLevel(s: Pick<PetSupply, 'count' | 'low_at'>): SupplyLevel {
  if (s.count <= 0) return 'out'
  return s.count <= s.low_at ? 'low' : 'good'
}

const PLURALS: Record<string, string> = { box: 'boxes', bag: 'bags', case: 'cases', can: 'cans', bottle: 'bottles', tub: 'tubs', pouch: 'pouches', jug: 'jugs', pack: 'packs' }

/** "1 bag", "4 bags", "6 boxes". */
export function countWord(n: number, unit: string): string {
  if (n === 1) return `1 ${unit}`
  const plural = PLURALS[unit.toLowerCase()] ?? (/(s|x|ch|sh)$/i.test(unit) ? `${unit}es` : `${unit}s`)
  return `${n} ${plural}`
}

/**
 * Roughly how many days until it runs out: the rest of the one in use, plus
 * the unopened ones. Null when we don't know how long one lasts.
 */
export function daysLeft(s: Pick<PetSupply, 'count' | 'lasts_days' | 'opened_at'>, now: Date): number | null {
  if (!s.lasts_days || s.count <= 0) return s.count <= 0 ? 0 : null
  const usedOfCurrent = s.opened_at ? Math.min(s.lasts_days, Math.max(0, differenceInCalendarDays(now, new Date(s.opened_at)))) : 0
  return s.count * s.lasts_days - usedOfCurrent
}

/** "about 3 months", "about 2 weeks", "a few days". */
export function describeDaysLeft(days: number): string {
  if (days <= 3) return 'a few days'
  if (days < 14) return `about ${days} days`
  if (days < 60) return `about ${Math.round(days / 7)} weeks`
  return `about ${Math.round(days / 30)} months`
}
