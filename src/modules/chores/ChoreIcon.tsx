import { choreIcon } from '../../core/tasks/icons'
import type { TaskStatus } from '../../core/tasks/schedule'
import { statusTint } from './labels'

const SIZES = {
  sm: 'size-7 text-base rounded-lg',
  md: 'size-12 text-2xl rounded-2xl',
  lg: 'size-16 text-4xl rounded-3xl',
}

/**
 * A chore's emoji in a soft rounded bubble. The bubble's colour follows the
 * chore's status (rose = overdue, amber = due, green = done today).
 */
export function ChoreIcon({
  task,
  status,
  size = 'md',
}: {
  task: { icon: string | null; title: string }
  status?: TaskStatus
  size?: keyof typeof SIZES
}) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center ${SIZES[size]} ${status ? statusTint(status) : 'bg-stone-100'}`}
    >
      {choreIcon(task)}
    </span>
  )
}
