import { getStatus, type Schedulable } from '../tasks/schedule'
import type { TaskCare } from '../../lib/database.types'

/**
 * How a piece of cat care is doing: good, soon (within 2 days), due, overdue,
 * or new (never logged yet). The Cats tab only flags two of them, to keep it
 * calm: ⏳ Soon and ⚠️ Due (overdue shows as Due too). Everything else is a
 * quiet grey "in 5 days".
 */
export type CareLevel = 'good' | 'soon' | 'due' | 'overdue' | 'new'

/** "Soon" means within this many days. */
const SOON_DAYS = 2

export function careLevel(task: Schedulable, now: Date): CareLevel {
  const status = getStatus(task, now)
  switch (status.kind) {
    case 'never':
      return 'new'
    case 'overdue':
      return status.unit === 'hours' && status.by < 1 ? 'due' : 'overdue'
    case 'due':
      return 'due'
    case 'done-today':
      return 'good'
    case 'upcoming':
      return status.unit === 'days' && status.in <= SOON_DAYS ? 'soon' : 'good'
  }
}

/** True when it needs doing now. */
export const needsAttention = (level: CareLevel) => level === 'due' || level === 'overdue'

/** The only two flags the Cats tab shows. */
export const FLAGS = {
  soon: { label: 'Soon', emoji: '⏳', className: 'bg-yellow-100 text-yellow-900' },
  due: { label: 'Due', emoji: '⚠️', className: 'bg-orange-100 text-orange-900' },
} as const

/** Which flag (if any) a level gets. */
export function flagOf(level: CareLevel): keyof typeof FLAGS | null {
  if (level === 'soon') return 'soon'
  if (level === 'due' || level === 'overdue') return 'due'
  return null
}

export type CareSection = 'scoop' | 'litter' | 'feeding' | 'grooming' | 'other' | 'meds'

/**
 * The kinds of cat care, with a fallback emoji, a short name, where they go
 * on the Cats tab, and their order within it.
 */
export const CARE: Record<TaskCare, { icon: string; label: string; section: CareSection; order: number }> = {
  scoop: { icon: '🐾', label: 'Daily scooping', section: 'scoop', order: 0 },
  litter: { icon: '🧽', label: 'Litter box deep clean', section: 'litter', order: 1 },
  fountain: { icon: '⛲', label: 'Water fountain deep clean', section: 'feeding', order: 2 },
  plates: { icon: '🍽️', label: 'Clean the cat plates', section: 'feeding', order: 3 },
  feeder: { icon: '🥣', label: 'Refill the automatic feeder', section: 'feeding', order: 4 },
  nails: { icon: '✂️', label: 'Nail trim', section: 'grooming', order: 5 },
  teeth: { icon: '🪥', label: 'Brush teeth', section: 'grooming', order: 6 },
  other: { icon: '🐾', label: 'Other cat care', section: 'other', order: 7 },
  dose: { icon: '💊', label: 'Medicine dose', section: 'meds', order: 8 },
  reorder: { icon: '🔁', label: 'Reorder medicine', section: 'meds', order: 9 },
}

/** Sort cat care into a steady order (kind, then name), so things stay where you expect them. */
export function byCareOrder<T extends { care: TaskCare | null; title: string }>(a: T, b: T): number {
  return CARE[a.care ?? 'other'].order - CARE[b.care ?? 'other'].order || a.title.localeCompare(b.title)
}
