import { careArt } from '../../core/cats/art'
import { choreIcon } from '../../core/tasks/icons'
import type { TaskCare } from '../../lib/database.types'
import type { TaskStatus } from '../../core/tasks/schedule'
import { statusTint } from './labels'

const SIZES = {
  sm: 'size-7 text-base rounded-lg',
  md: 'size-12 text-2xl rounded-2xl',
  lg: 'size-16 text-4xl rounded-3xl',
}
const ART_PX = { sm: 24, md: 40, lg: 54 }

/**
 * A chore's emoji in a soft rounded bubble. The bubble's colour follows the
 * chore's status (rose = overdue, amber = due, green = done today).
 * Cat care chores show their picture instead of the emoji.
 */
export function ChoreIcon({
  task,
  status,
  size = 'md',
}: {
  task: { icon: string | null; title: string; care?: TaskCare | null }
  status?: TaskStatus
  size?: keyof typeof SIZES
}) {
  const art = careArt(task)
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center ${SIZES[size]} ${status ? statusTint(status) : 'bg-stone-100'}`}
    >
      {art ? <img src={art} alt="" width={ART_PX[size]} height={ART_PX[size]} className="object-contain" style={{ width: ART_PX[size], height: ART_PX[size] }} /> : choreIcon(task)}
    </span>
  )
}
