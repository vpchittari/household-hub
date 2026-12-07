import type { FoodLevel } from '../../lib/database.types'

/** How much is left of the open one, from full to out. */
export const LEVELS: { key: FoodLevel; label: string; fill: number }[] = [
  { key: 'full', label: 'Full', fill: 1 },
  { key: 'half', label: 'Half', fill: 0.5 },
  { key: 'low', label: 'Low', fill: 0.2 },
  { key: 'out', label: 'Out', fill: 0 },
]

export function levelOf(key: FoodLevel) {
  return LEVELS.find((l) => l.key === key) ?? LEVELS[0]
}

/**
 * "Finished one": with 2+ packs, the next pack is opened (count goes down,
 * level back to full). With the last one, it's out.
 */
export function finishOne(item: { count: number; level: FoodLevel }): { count: number; level: FoodLevel } {
  if (item.count > 1) return { count: item.count - 1, level: 'full' }
  return { count: 1, level: 'out' }
}
