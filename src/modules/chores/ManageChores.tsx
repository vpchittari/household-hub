import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { CHORE_AREAS, useTasks } from '../../core/tasks/hooks'
import { describeInterval } from '../../core/tasks/schedule'
import { buttonClass } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { ChoreIcon } from './ChoreIcon'
import { effortLabel } from './labels'

/** /chores/manage: every chore A–Z. Tap one to edit it; add new ones here. Cat chores open their Cats editor. */
export function ManageChores() {
  const { household } = useHousehold()
  const tasks = useTasks(household.id, CHORE_AREAS)
  const list = [...(tasks.data ?? [])].sort((a, b) => a.title.localeCompare(b.title))

  return (
    <>
      <Link to="/chores" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Chores
      </Link>
      <div className="flex items-end justify-between">
        <h1 className="text-2xl font-bold">Manage chores 🛠️</h1>
        <Link to="/chores/new" className={buttonClass('primary', 'px-3 text-sm')}>
          <Plus aria-hidden className="size-4" /> New
        </Link>
      </div>
      <ErrorText error={tasks.error} />

      {tasks.isSuccess && list.length === 0 && (
        <Card>
          <p className="text-stone-600">No chores yet. Tap New to add one.</p>
        </Card>
      )}

      {list.length > 0 && (
        <Card className="p-2">
          <ul className="divide-y divide-stone-100">
            {list.map((t) => (
              <li key={t.id}>
                <Link to={t.area === 'cats' ? `/cats/task/${t.id}` : `/chores/${t.id}`} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-stone-50">
                  <ChoreIcon task={t} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{t.title}</span>
                    <span className="block text-xs text-stone-500">
                      {describeInterval(t.interval_value, t.interval_unit, t.interval_max)} · {effortLabel(t.effort)}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 text-stone-300" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
