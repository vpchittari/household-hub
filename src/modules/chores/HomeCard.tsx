import { Link } from 'react-router-dom'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useTasks } from '../../core/tasks/hooks'
import { describeStatus, getStatus, sortByPriority } from '../../core/tasks/schedule'
import { Card } from '../../ui/Card'
import { needsDoing, statusColor } from './labels'

/** On Home: what needs doing now, most urgent first (top 3). */
export default function ChoresHomeCard() {
  const { household } = useHousehold()
  const tasks = useTasks(household.id)
  if (!tasks.isSuccess) return null

  const now = new Date()
  const toDo = sortByPriority(tasks.data, now).filter((t) => needsDoing(getStatus(t, now)))

  return (
    <Card title="Chores">
      {tasks.data.length === 0 ? (
        <p className="text-sm text-stone-600">No chores set up yet.</p>
      ) : toDo.length === 0 ? (
        <p className="text-sm text-emerald-700">All caught up.</p>
      ) : (
        <ul className="space-y-1">
          {toDo.slice(0, 3).map((t) => {
            const status = getStatus(t, now)
            return (
              <li key={t.id} className="flex justify-between gap-3 text-sm">
                <span className="truncate font-medium">{t.title}</span>
                <span className={`shrink-0 ${statusColor(status)}`}>{describeStatus(status)}</span>
              </li>
            )
          })}
        </ul>
      )}
      <Link to="/chores" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
        {toDo.length > 3 ? `See all ${toDo.length} to do` : 'Open chores'}
      </Link>
    </Card>
  )
}
