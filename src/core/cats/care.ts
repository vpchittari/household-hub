import { getStatus, type Schedulable } from '../tasks/schedule'
import type { TaskCare } from '../../lib/database.types'

/**
 * How a piece of cat care is doing, as one of five levels the Cats tab
 * colours: good (green), soon (yellow), due (orange), overdue (red), and new
 * (grey: never logged yet).
 */
export type CareLevel = 'good' | 'soon' | 'due' | 'overdue' | 'new'

export const LEVELS: Record<CareLevel, { label: string; emoji: string; tile: string; badge: string; text: string; rank: number }> = {
  overdue: { label: 'Overdue', emoji: '❗', tile: 'bg-rose-50 ring-rose-300', badge: 'bg-rose-500 text-white', text: 'text-rose-700', rank: 0 },
  due: { label: 'Due', emoji: '⚠️', tile: 'bg-orange-50 ring-orange-300', badge: 'bg-orange-400 text-white', text: 'text-orange-700', rank: 1 },
  soon: { label: 'Soon', emoji: '⏳', tile: 'bg-yellow-50 ring-yellow-200', badge: 'bg-yellow-300 text-yellow-950', text: 'text-yellow-800', rank: 2 },
  new: { label: 'Not tracked yet', emoji: '➕', tile: 'bg-stone-50 ring-stone-200', badge: 'bg-stone-200 text-stone-600', text: 'text-stone-500', rank: 3 },
  good: { label: 'All good', emoji: '✨', tile: 'bg-emerald-50 ring-emerald-200', badge: 'bg-emerald-500 text-white', text: 'text-emerald-700', rank: 4 },
}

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

/** True when it needs doing now (counted in "needs attention" and on Home). */
export const needsAttention = (level: CareLevel) => level === 'due' || level === 'overdue'

/** The kinds of cat care, with their icon, a short name, and the section of the Cats tab they go in. */
export const CARE: Record<TaskCare, { icon: string; label: string; section: 'litter' | 'feeding' | 'grooming' | 'meds' | 'other' }> = {
  litter: { icon: '🧹', label: 'Litter box deep clean', section: 'litter' },
  fountain: { icon: '⛲', label: 'Water fountain deep clean', section: 'feeding' },
  plates: { icon: '🍽️', label: 'Clean the cat plates', section: 'feeding' },
  nails: { icon: '✂️', label: 'Nail trim', section: 'grooming' },
  teeth: { icon: '🪥', label: 'Brush teeth', section: 'grooming' },
  dose: { icon: '💊', label: 'Medicine dose', section: 'meds' },
  reorder: { icon: '🔁', label: 'Reorder medicine', section: 'meds' },
  other: { icon: '🐾', label: 'Cat care', section: 'other' },
}
