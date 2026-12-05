import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { format, subHours } from 'date-fns'
import { Search, X } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { useCompleteTask } from '../../core/tasks/hooks'
import { describeStatus, getStatus } from '../../core/tasks/schedule'
import { searchTasks } from '../../core/tasks/search'
import type { TaskWithStatus } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { ChoreIcon } from './ChoreIcon'
import { statusColor } from './labels'

type Props = {
  /** Every active chore, most urgent first. */
  tasks: TaskWithStatus[]
  /** The chore picked to log, if any. Rows further down the page can pick one too. */
  selected: TaskWithStatus | null
  onSelect: (task: TaskWithStatus | null) => void
  onLogged: (completionId: string, task: TaskWithStatus) => void
}

/**
 * "Log a chore": type a few letters ("clean pink"), tap the match, say who
 * did it and when, done. It only finds chores you already have; new ones
 * are added under Manage chores.
 */
export function LogChore({ tasks, selected, onSelect, onLogged }: Props) {
  const [query, setQuery] = useState('')

  if (selected) {
    return (
      <LogConfirm
        task={selected}
        onCancel={() => onSelect(null)}
        onLogged={(id) => {
          setQuery('')
          onSelect(null)
          onLogged(id, selected)
        }}
      />
    )
  }

  const typed = query.trim()
  const matches = typed ? searchTasks(typed, tasks) : []
  const now = new Date()

  return (
    <Card>
      <form
        role="search"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          if (matches[0]) onSelect(matches[0]) // Return picks the top match
        }}
      >
        <label htmlFor="log-chore" className="mb-2 block text-base font-semibold">
          Log a chore ✍️
        </label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-stone-400" />
          <input
            id="log-chore"
            type="text"
            enterKeyHint="go"
            autoComplete="off"
            autoCorrect="off"
            placeholder="What did you do? e.g. litter"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="block min-h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 pr-10 pl-10 text-base placeholder:text-stone-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100"
            >
              <X aria-hidden className="size-4" />
            </button>
          )}
        </div>
      </form>

      {matches.length > 0 && (
        <ul aria-label="Matching chores" className="mt-2 divide-y divide-stone-100">
          {matches.map((t) => {
            const status = getStatus(t, now)
            return (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => onSelect(t)}
                  className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left hover:bg-stone-50"
                >
                  <ChoreIcon task={t} status={status} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      <Highlight text={t.title} query={typed} />
                    </span>
                    <span className={`block text-xs ${statusColor(status)}`}>{describeStatus(status)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {typed && matches.length === 0 && (
        <p className="mt-3 text-sm text-stone-600">
          No chore matches “{typed}”. New chores go in{' '}
          <Link to="manage" className="font-semibold text-brand-700 underline">
            Manage chores
          </Link>
          .
        </p>
      )}
    </Card>
  )
}

/** Bold the parts of the title that match what you typed. */
function Highlight({ text, query }: { text: string; query: string }) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return <>{text}</>
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const parts = text.split(new RegExp(`(${escaped.join('|')})`, 'gi'))
  return (
    <>
      {parts.map((part, i) =>
        words.includes(part.toLowerCase()) ? (
          <strong key={i} className="text-brand-800">
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

/** Step two: who did it, and when. Defaults are "me, just now". */
function LogConfirm({
  task,
  onCancel,
  onLogged,
}: {
  task: TaskWithStatus
  onCancel: () => void
  onLogged: (completionId: string) => void
}) {
  const { member, household } = useHousehold()
  const members = useHouseholdMembers(household.id)
  const complete = useCompleteTask(household.id)
  const [who, setWho] = useState(member.id)
  const [when, setWhen] = useState<'now' | 'earlier'>('now')
  // <input type="datetime-local"> wants "2026-12-04T09:30" in local time.
  const [earlier, setEarlier] = useState(() => format(subHours(new Date(), 1), "yyyy-MM-dd'T'HH:mm"))
  const [problem, setProblem] = useState<string | null>(null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    let doneAt: Date | undefined
    if (when === 'earlier') {
      doneAt = new Date(earlier) // no time zone in the string, so it's read as local time
      if (Number.isNaN(doneAt.getTime())) return setProblem('Pick a date and time.')
      if (doneAt > new Date()) return setProblem("That's in the future. Pick a time that's already passed.")
    }
    setProblem(null)
    complete.mutate({ taskId: task.id, memberId: who, doneAt }, { onSuccess: onLogged })
  }

  const pill = (active: boolean) =>
    `inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold ring-1 transition-colors ${
      active ? 'bg-brand-50 text-brand-800 ring-brand-600' : 'bg-white text-stone-700 ring-stone-200 hover:bg-stone-50'
    }`

  return (
    <Card>
      <form onSubmit={handleSubmit} className="space-y-4" aria-label={`Log ${task.title}`}>
        <div className="flex items-center gap-3">
          <ChoreIcon task={task} status={getStatus(task, new Date())} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-stone-500">Logging</p>
            <p className="text-lg leading-tight font-bold">{task.title}</p>
          </div>
          <button
            type="button"
            aria-label="Cancel"
            onClick={onCancel}
            className="flex size-10 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-stone-700">Who did it?</legend>
          <div className="flex flex-wrap gap-2">
            {(members.data ?? [member]).map((m) => (
              <button key={m.id} type="button" aria-pressed={who === m.id} onClick={() => setWho(m.id)} className={pill(who === m.id)}>
                <MemberAvatar member={m} size="sm" />
                {m.id === member.id ? 'Me' : m.display_name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-stone-700">When?</legend>
          <div className="flex gap-2">
            <button type="button" aria-pressed={when === 'now'} onClick={() => setWhen('now')} className={pill(when === 'now')}>
              ⚡ Just now
            </button>
            <button type="button" aria-pressed={when === 'earlier'} onClick={() => setWhen('earlier')} className={pill(when === 'earlier')}>
              🕰️ Earlier
            </button>
          </div>
          {when === 'earlier' && (
            <input
              type="datetime-local"
              aria-label="When it was done"
              value={earlier}
              max={format(new Date(), "yyyy-MM-dd'T'HH:mm")}
              onChange={(e) => setEarlier(e.target.value)}
              className="mt-2 block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          )}
        </fieldset>

        <Button type="submit" className="w-full" busy={complete.isPending}>
          Log it ✓
        </Button>
        {problem && <p className="text-sm text-rose-700">{problem}</p>}
        <ErrorText error={complete.error} />
      </form>
    </Card>
  )
}
