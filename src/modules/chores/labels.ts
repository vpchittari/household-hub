import type { TaskStatus } from '../../core/tasks/schedule'

/** Text colour for each status. Overdue is red, due is amber, done is green. */
export function statusColor(status: TaskStatus): string {
  switch (status.kind) {
    case 'overdue':
      return 'text-rose-700'
    case 'due':
    case 'never':
      return 'text-amber-700'
    case 'done-today':
      return 'text-emerald-700'
    case 'upcoming':
      return 'text-stone-500'
  }
}

/** 1–3 easy, 4–6 medium, 7–10 hard. */
export function effortLabel(effort: number): string {
  if (effort <= 3) return 'Easy'
  if (effort <= 6) return 'Medium'
  return 'Hard'
}

/** True for statuses that need doing now (counted on Home and in the summary). */
export function needsDoing(status: TaskStatus): boolean {
  return status.kind === 'overdue' || status.kind === 'due' || status.kind === 'never'
}

/** Pastel background for a chore's icon bubble, matching its status colour. */
export function statusTint(status: TaskStatus): string {
  switch (status.kind) {
    case 'overdue':
      return 'bg-rose-100'
    case 'due':
    case 'never':
      return 'bg-amber-100'
    case 'done-today':
      return 'bg-emerald-100'
    case 'upcoming':
      return 'bg-sky-50'
  }
}
