import { Link } from 'react-router-dom'
import { useHousehold } from '../../core/household/HouseholdContext'
import { CHORE_AREAS, useTasks } from '../../core/tasks/hooks'
import { describeStatus, getStatus, sortByPriority } from '../../core/tasks/schedule'
import { Card } from '../../ui/Card'
import { ChoreIcon } from './ChoreIcon'
import { needsDoing, statusColor } from './labels'

/** On Home: the top 3 suggested chores, each with its little icon. */
export default function ChoresHomeCard() {
  const { household } = useHousehold()
  const tasks = useTasks(household.id, CHORE_AREAS)
  if (!tasks.isSuccess) return null

  const now = new Date()
  const toDo = sortByPriority(tasks.data, now).filter((t) => needsDoing(getStatus(t, now)))

  return (
    <Card title="Chores 🧹">
      {tasks.data.length === 0 ? (
        <p className="text-sm text-stone-600">No chores set up yet. 🌱</p>
      ) : toDo.length === 0 ? (
        <p className="text-sm font-medium text-emerald-700">All caught up! 🎉</p>
      ) : (
        <ul className="space-y-2">
          {toDo.slice(0, 3).map((t) => {
            const status = getStatus(t, now)
            return (
              <li key={t.id} className="flex items-center gap-2 text-sm">
                <ChoreIcon task={t} status={status} size="sm" />
                <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
                <span className={`shrink-0 ${statusColor(status)}`}>{describeStatus(status)}</span>
              </li>
            )
          })}
        </ul>
      )}
      <Link to="/chores" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
        {toDo.length > 3 ? `See all ${toDo.length} suggested` : 'Open chores'}
      </Link>
    </Card>
  )
}
