import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronRight, Settings2 } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers, usePets } from '../../core/household/hooks'
import { CHORE_AREAS, useCompleteTask, useTasks, useUndoCompletion } from '../../core/tasks/hooks'
import { choreIcon } from '../../core/tasks/icons'
import { describeInterval, describeStatus, getStatus, sortByPriority } from '../../core/tasks/schedule'
import { EASY_EFFORT, QUICK_MINUTES, taskBoard, type BoardFilters } from '../../core/tasks/stats'
import type { Member, TaskWithStatus } from '../../lib/database.types'
import { PetAvatar } from '../../ui/Avatars'
import { buttonClass } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { ChoreIcon } from './ChoreIcon'
import { LogChore } from './LogChore'
import { effortLabel, needsDoing, statusColor } from './labels'
import { WhoDidWhat } from './WhoDidWhat'

const FILTERS_KEY = 'chores.board-filters'
function savedFilters(): BoardFilters {
  try {
    const f = JSON.parse(localStorage.getItem(FILTERS_KEY) ?? '{}') as Partial<BoardFilters>
    return { quick: !!f.quick, easy: !!f.easy }
  } catch {
    return { quick: false, easy: false }
  }
}

/**
 * The Chores tab:
 * - Who's done what: this week's (or month's) chores per person.
 * - Chore log: a button to /chores/log (who did what, when).
 * - Log a chore: type to find one, then say who and when.
 * - Task board: every chore, most urgent first, each with a quick ✓ ("I just
 *   did it"). Filters: "I have 15 minutes" and "Easy only" (effort ≤ 3);
 *   they're remembered on this phone.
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
  const [filters, setFilters] = useState<BoardFilters>(savedFilters)
  const filtering = filters.quick || filters.easy
  const board = taskBoard(tasks.data ?? [], filters, now)
  function toggle(key: keyof BoardFilters) {
    const next = { ...filters, [key]: !filters[key] }
    setFilters(next)
    localStorage.setItem(FILTERS_KEY, JSON.stringify(next))
  }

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
            <WhoDidWhat />
            <Link
              to="log"
              className="flex min-h-12 items-center justify-between rounded-2xl bg-white px-4 font-semibold ring-1 ring-stone-200 transition-transform active:scale-[0.98]"
            >
              <span>
                📋 Chore log <span className="text-sm font-normal text-stone-500">· who did what, when</span>
              </span>
              <ChevronRight aria-hidden className="size-5 text-stone-400" />
            </Link>

            <LogChore
              tasks={sorted}
              selected={selected}
              onSelect={setSelected}
              onLogged={(completionId, task) => setToast({ completionId, task })}
            />

            <section aria-labelledby="board-heading" className="space-y-2">
              <h2 id="board-heading" className="px-1 text-sm font-bold tracking-wide text-stone-500 uppercase">
                Task board
              </h2>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filters">
                <FilterChip on={filters.quick} onClick={() => toggle('quick')}>
                  ⏱️ I have {QUICK_MINUTES} minutes
                </FilterChip>
                <FilterChip on={filters.easy} onClick={() => toggle('easy')}>
                  🪶 Easy only
                </FilterChip>
              </div>
              <p className="px-1 text-xs text-stone-500">
                {filtering
                  ? `${board.shown.length} ${board.shown.length === 1 ? 'chore fits' : 'chores fit'} · most urgent first`
                  : 'Most urgent first'}
              </p>
              {!filtering && suggested.length === 0 && <CaughtUp />}
              {board.shown.length === 0 ? (
                <p className="py-4 text-center text-sm text-stone-500">Nothing fits. Try turning a filter off.</p>
              ) : (
                <ul className="space-y-2">
                  {board.shown.map((t) => (
                    <ChoreRow key={t.id} {...rowProps(t)} />
                  ))}
                </ul>
              )}
              {filtering && board.hidden.length > 0 && (
                <p className="px-2 pt-1 text-center text-xs text-stone-500">
                  Hidden by the {filters.quick && filters.easy ? 'filters' : 'filter'}:{' '}
                  {board.hidden
                    .slice(0, 3)
                    .map((t) => `${t.title} (${t.est_minutes ? `${t.est_minutes} min` : 'no time set'}${t.effort > EASY_EFFORT ? `, ${effortLabel(t.effort).toLowerCase()}` : ''})`)
                    .join(', ')}
                  {board.hidden.length > 3 ? ` and ${board.hidden.length - 3} more` : ''}
                </p>
              )}
            </section>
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
  const interval = describeInterval(task.interval_value, task.interval_unit, task.interval_max)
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
          <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] font-semibold text-stone-600">
            {task.est_minutes && <span className="rounded-full bg-stone-100 px-1.5 py-px">⏱ {task.est_minutes} min</span>}
            <span className="rounded-full bg-stone-100 px-1.5 py-px">
              {task.effort <= EASY_EFFORT ? '🪶 ' : ''}
              {effortLabel(task.effort)}
            </span>
            <span className="font-medium text-stone-400">{interval}</span>
          </span>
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

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-10 rounded-full px-3.5 text-sm font-bold ring-1 transition-colors ${on ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-600 ring-stone-200'}`}
    >
      {children}
    </button>
  )
}
