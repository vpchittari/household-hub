import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Settings2 } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers, usePets } from '../../core/household/hooks'
import { CHORE_AREAS, useCompleteTask, useTasks, useUndoCompletion } from '../../core/tasks/hooks'
import { choreIcon } from '../../core/tasks/icons'
import { describeInterval, describeStatus, getStatus, sortByPriority } from '../../core/tasks/schedule'
import type { Member, TaskWithStatus } from '../../lib/database.types'
import { PetAvatar } from '../../ui/Avatars'
import { buttonClass } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { ChoreIcon } from './ChoreIcon'
import { LogChore } from './LogChore'
import { needsDoing, statusColor } from './labels'

/**
 * The Chores tab:
 * - Log a chore: type to find one, then say who and when.
 * - Suggested: chores that are due or overdue for how often they should be
 *   done, most overdue first, each with a quick ✓ ("I just did it").
 * - Coming up: everything else.
 * Cat care chores (scooping, deep cleans, the fountain…) are listed here too,
 * as well as on the Cats tab.
 */
export function ChoresScreen() {
  const { member, household } = useHousehold()
  const tasks = useTasks(household.id, CHORE_AREAS)
  const members = useHouseholdMembers(household.id)
  const complete = useCompleteTask(household.id)
  const undo = useUndoCompletion(household.id)
  const [selected, setSelected] = useState<TaskWithStatus | null>(null)
  const [toast, setToast] = useState<{ completionId: string; task: TaskWithStatus } | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  const now = new Date()
  const sorted = sortByPriority(tasks.data ?? [], now)
  const suggested = sorted.filter((t) => needsDoing(getStatus(t, now)))
  const comingUp = sorted.filter((t) => !needsDoing(getStatus(t, now)))

  function quickDone(task: TaskWithStatus) {
    complete.mutate(
      { taskId: task.id, memberId: member.id },
      { onSuccess: (completionId) => setToast({ completionId, task }) },
    )
  }

  function pick(task: TaskWithStatus) {
    setSelected(task)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const rowProps = (task: TaskWithStatus) => ({
    task,
    now,
    members: members.data ?? [],
    busy: complete.isPending && complete.variables?.taskId === task.id,
    justDone: toast?.task.id === task.id,
    onPick: () => pick(task),
    onDone: () => quickDone(task),
  })

  return (
    <>
      <div className="flex items-end justify-between pt-2">
        <div>
          <h1 className="text-2xl font-bold">Chores 🧹</h1>
          {tasks.isSuccess && sorted.length > 0 && (
            <p className="text-sm text-stone-500">
              {suggested.length === 0 ? 'All caught up ✨' : `${suggested.length} could use some love`}
            </p>
          )}
        </div>
        <Link to="manage" className={buttonClass('ghost', 'px-3 text-sm')}>
          <Settings2 aria-hidden className="size-4" /> Manage
        </Link>
      </div>

      <ErrorText error={tasks.error ?? complete.error ?? undo.error} />

      {tasks.isSuccess && sorted.length === 0 ? (
        <Card className="text-center">
          <p className="text-5xl" aria-hidden>
            🌱
          </p>
          <h2 className="mt-2 text-lg font-bold">No chores yet</h2>
          <p className="mt-1 mb-4 text-stone-600">Add the chores you do around the house, then log them here.</p>
          <Link to="new" className={buttonClass('primary', 'w-full')}>
            Add your first chore
          </Link>
        </Card>
      ) : (
        tasks.isSuccess && (
          <>
            <LogChore
              tasks={sorted}
              selected={selected}
              onSelect={setSelected}
              onLogged={(completionId, task) => setToast({ completionId, task })}
            />

            <section aria-labelledby="suggested-heading" className="space-y-2">
              <h2 id="suggested-heading" className="px-1 text-sm font-bold tracking-wide text-stone-500 uppercase">
                Suggested
              </h2>
              {suggested.length === 0 ? (
                <CaughtUp />
              ) : (
                <ul className="space-y-2">
                  {suggested.map((t) => (
                    <ChoreRow key={t.id} {...rowProps(t)} />
                  ))}
                </ul>
              )}
            </section>

            {comingUp.length > 0 && (
              <section aria-labelledby="coming-heading" className="space-y-2">
                <h2 id="coming-heading" className="px-1 text-sm font-bold tracking-wide text-stone-500 uppercase">
                  Coming up
                </h2>
                <ul className="space-y-2">
                  {comingUp.map((t) => (
                    <ChoreRow key={t.id} {...rowProps(t)} />
                  ))}
                </ul>
              </section>
            )}
          </>
        )
      )}

      {toast && (
        <Toast
          message={`Nice! ${choreIcon(toast.task)} ${toast.task.title} logged`}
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

/** Shown in Suggested when nothing needs doing: the cats, napping. */
function CaughtUp() {
  const { household } = useHousehold()
  const pets = usePets(household.id)
  return (
    <Card className="text-center">
      <div className="flex justify-center gap-1">
        {pets.data?.length ? pets.data.map((p) => <PetAvatar key={p.id} pet={p} size={44} />) : <span className="text-4xl">🐈</span>}
      </div>
      <p className="mt-2 font-semibold">All caught up! 🎉</p>
      <p className="text-sm text-stone-500">Nothing's due. Time for a cat nap. 💤</p>
    </Card>
  )
}

function ChoreRow({
  task,
  now,
  members,
  busy,
  justDone,
  onPick,
  onDone,
}: {
  task: TaskWithStatus
  now: Date
  members: Member[]
  busy: boolean
  justDone: boolean
  onPick: () => void
  onDone: () => void
}) {
  const status = getStatus(task, now)
  const doneBy = members.find((m) => m.id === task.last_done_by)?.display_name
  const details = [describeInterval(task.interval_value, task.interval_unit, task.interval_max), task.est_minutes ? `${task.est_minutes} min` : null]
    .filter(Boolean)
    .join(' · ')
  const doneToday = status.kind === 'done-today'

  return (
    <li className="flex items-center gap-3 rounded-3xl bg-white p-2.5 shadow-soft ring-1 ring-stone-900/5">
      {/* Tapping the chore opens "who and when" at the top of the page. */}
      <button type="button" onClick={onPick} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className={justDone ? 'animate-pop' : ''}>
          <ChoreIcon task={task} status={status} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{task.title}</span>
          <span className={`block text-sm font-medium ${statusColor(status)}`}>
            {describeStatus(status)}
            {doneToday && doneBy ? ` · ${doneBy}` : ''}
          </span>
          <span className="block text-xs text-stone-400">{details}</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onDone}
        disabled={busy}
        aria-label={`Mark ${task.title} done`}
        className={`flex size-12 shrink-0 items-center justify-center rounded-full transition-all active:scale-90 disabled:opacity-50 ${
          doneToday
            ? 'bg-emerald-100 text-emerald-700'
            : 'bg-stone-100 text-stone-500 hover:bg-brand-50 hover:text-brand-700'
        }`}
      >
        <Check aria-hidden className="size-6" strokeWidth={2.5} />
      </button>
    </li>
  )
}
