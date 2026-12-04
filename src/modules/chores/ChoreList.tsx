import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Plus } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { useCompleteTask, useTasks, useUndoCompletion } from '../../core/tasks/hooks'
import { describeInterval, describeStatus, getStatus, sortByPriority } from '../../core/tasks/schedule'
import type { Member, TaskWithStatus } from '../../lib/database.types'
import { buttonClass } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { needsDoing, statusColor } from './labels'

/** All chores, most urgent first, each with a Done button. */
export function ChoreList() {
  const { member, household } = useHousehold()
  const tasks = useTasks(household.id)
  const members = useHouseholdMembers(household.id)
  const complete = useCompleteTask(household.id)
  const undo = useUndoCompletion(household.id)
  const [toast, setToast] = useState<{ completionId: string; title: string } | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  const now = new Date()
  const sorted = sortByPriority(tasks.data ?? [], now)
  const toDo = sorted.filter((t) => needsDoing(getStatus(t, now))).length

  function markDone(task: TaskWithStatus) {
    complete.mutate(
      { taskId: task.id, memberId: member.id },
      { onSuccess: (completionId) => setToast({ completionId, title: task.title }) },
    )
  }

  return (
    <>
      <div className="flex items-end justify-between pt-2">
        <div>
          <h1 className="text-2xl font-bold">Chores</h1>
          {tasks.isSuccess && sorted.length > 0 && (
            <p className="text-sm text-stone-500">{toDo === 0 ? 'All caught up' : `${toDo} to do now`}</p>
          )}
        </div>
        <Link to="new" className={buttonClass('ghost', 'px-3')}>
          <Plus aria-hidden className="size-5" /> Add
        </Link>
      </div>

      <ErrorText error={tasks.error ?? complete.error ?? undo.error} />

      {tasks.isSuccess && sorted.length === 0 && (
        <Card title="No chores yet">
          <p className="mb-4 text-stone-600">Start from a list of common chores, or add your own.</p>
          <div className="flex flex-col gap-2">
            <Link to="starter" className={buttonClass('primary', 'w-full')}>
              Pick from starter chores
            </Link>
            <Link to="new" className={buttonClass('secondary', 'w-full')}>
              Add my own
            </Link>
          </div>
        </Card>
      )}

      <ul className="space-y-2">
        {sorted.map((task) => (
          <ChoreRow
            key={task.id}
            task={task}
            now={now}
            members={members.data ?? []}
            busy={complete.isPending && complete.variables?.taskId === task.id}
            onDone={() => markDone(task)}
          />
        ))}
      </ul>

      {sorted.length > 0 && (
        <p className="pt-2 text-center">
          <Link to="starter" className="text-sm font-semibold text-brand-700 underline">
            Add from starter chores
          </Link>
        </p>
      )}

      {toast && (
        <Toast
          message={`Done: ${toast.title}`}
          actionLabel="Undo"
          onAction={() => {
            undo.mutate(toast.completionId)
            setToast(null)
          }}
          onClose={closeToast}
        />
      )}
    </>
  )
}

function ChoreRow({
  task,
  now,
  members,
  busy,
  onDone,
}: {
  task: TaskWithStatus
  now: Date
  members: Member[]
  busy: boolean
  onDone: () => void
}) {
  const status = getStatus(task, now)
  const doneBy = members.find((m) => m.id === task.last_done_by)?.display_name
  const details = [
    describeInterval(task.interval_value, task.interval_unit),
    `Effort ${task.effort}/10`,
    task.est_minutes ? `${task.est_minutes} min` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200">
      <Link to={task.id} className="min-w-0 flex-1">
        <p className="truncate font-semibold">{task.title}</p>
        <p className="text-sm text-stone-500">{details}</p>
        <p className={`text-sm font-medium ${statusColor(status)}`}>
          {describeStatus(status)}
          {status.kind === 'done-today' && doneBy ? ` · ${doneBy}` : ''}
        </p>
      </Link>
      <button
        type="button"
        onClick={onDone}
        disabled={busy}
        aria-label={`Mark ${task.title} done`}
        className={`flex size-12 shrink-0 items-center justify-center rounded-full ring-1 transition-colors disabled:opacity-50 ${
          status.kind === 'done-today'
            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
            : 'bg-white text-stone-600 ring-stone-300 hover:bg-brand-50 hover:text-brand-700'
        }`}
      >
        <Check aria-hidden className="size-6" />
      </button>
    </li>
  )
}
