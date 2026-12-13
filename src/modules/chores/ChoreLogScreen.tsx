import { useState } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { ChevronLeft } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { useChoreLog, useReassignCompletion, useUndoCompletion, type ChoreLogTask } from '../../core/tasks/hooks'
import { groupByDay, weeklyBars, type LoggedChore } from '../../core/tasks/stats'
import type { Member } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { ChoreIcon } from './ChoreIcon'

const MAX_WEEKS = 52

/**
 * /chores/log: who did what, when. A bar per week (split by person), then
 * every chore logged, newest first, grouped by day. Tap an entry to fix who
 * did it or undo it. Cat care chores are included; medicine doses aren't.
 */
export function ChoreLogScreen() {
  const { household } = useHousehold()
  const members = useHouseholdMembers(household.id)
  const [weeks, setWeeks] = useState(4)
  const log = useChoreLog(household.id, weeks)
  const [who, setWho] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const people = members.data ?? []
  const tasks = log.data?.tasks ?? new Map<string, ChoreLogTask>()
  const effortOf = new Map([...tasks.values()].map((t) => [t.id, { id: t.id, title: t.title, effort: t.effort }]))
  const now = new Date()
  const ids = who ? [who] : people.map((m) => m.id)
  const bars = weeklyBars(log.data?.logs ?? [], effortOf, ids, now, weeks)
  const most = Math.max(1, ...bars.map((b) => b.tallies.reduce((n, t) => n + t.chores, 0)))
  const totals = ids.map((id) => ({ member: people.find((m) => m.id === id), chores: bars.reduce((n, b) => n + (b.tallies.find((t) => t.memberId === id)?.chores ?? 0), 0) }))
  const entries = (log.data?.logs ?? []).filter((l) => !who || l.member_id === who)
  const days = groupByDay(entries, now)

  return (
    <>
      <Link to="/chores" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Chores
      </Link>
      <h1 className="text-2xl font-bold">Chore log 📋</h1>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Show chores by">
        <Chip on={who === null} onClick={() => setWho(null)}>
          Everyone
        </Chip>
        {people.map((m) => (
          <Chip key={m.id} on={who === m.id} onClick={() => setWho(m.id)}>
            <MemberAvatar member={m} size="sm" /> {m.display_name}
          </Chip>
        ))}
      </div>

      <ErrorText error={log.error ?? members.error} />

      {log.isSuccess && members.isSuccess && (
        <>
          <Card>
            <div className="flex items-baseline justify-between">
              <h2 className="font-bold">{weeks === 4 ? 'Last 4 weeks' : `Last ${weeks} weeks`}</h2>
              <span className="text-xs text-stone-500">chores done</span>
            </div>
            <ul className="mt-3 space-y-2">
              {bars.slice(0, 8).map((b) => {
                const total = b.tallies.reduce((n, t) => n + t.chores, 0)
                return (
                  <li key={b.label} className="grid grid-cols-[3.5rem_1fr_1.5rem] items-center gap-2 text-sm">
                    <span className="text-stone-500">{b.label}</span>
                    <span className="flex h-3.5 overflow-hidden rounded-full bg-stone-100" aria-hidden>
                      <span className="flex h-full" style={{ width: `${(total / most) * 100}%` }}>
                        {b.tallies.map((t) => (
                          <span key={t.memberId} className="h-full" style={{ flexGrow: t.chores, backgroundColor: people.find((m) => m.id === t.memberId)?.color }} />
                        ))}
                      </span>
                    </span>
                    <span className="text-right font-semibold text-stone-600">{total}</span>
                  </li>
                )
              })}
            </ul>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500">
              {totals.map(({ member, chores }) =>
                member ? (
                  <span key={member.display_name} className="inline-flex items-center gap-1">
                    <span aria-hidden className="inline-block size-2.5 rounded-sm" style={{ backgroundColor: member.color }} />
                    {member.display_name} {chores}
                  </span>
                ) : null,
              )}
            </p>
          </Card>

          {days.length === 0 && <p className="py-6 text-center text-stone-500">No chores logged in these weeks.</p>}
          {days.map((day) => (
            <section key={day.key} aria-label={day.label} className="space-y-2">
              <h2 className="px-1 text-sm font-bold tracking-wide text-stone-500 uppercase">{day.label}</h2>
              <Card className="px-3 py-1">
                <ul className="divide-y divide-stone-100">
                  {day.entries.map((entry) => (
                    <LogEntry
                      key={entry.id}
                      entry={entry}
                      task={tasks.get(entry.task_id)}
                      people={people}
                      open={open === entry.id}
                      onToggle={() => setOpen(open === entry.id ? null : entry.id)}
                    />
                  ))}
                </ul>
              </Card>
            </section>
          ))}

          {weeks < MAX_WEEKS && (
            <Button variant="secondary" className="w-full" onClick={() => setWeeks((w) => Math.min(MAX_WEEKS, w + 4))}>
              Show 4 more weeks
            </Button>
          )}
          <p className="px-1 text-center text-xs text-stone-500">Tap an entry to fix who did it or undo it. Medicine doses are on the Cats tab.</p>
        </>
      )}
    </>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ring-1 ${on ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-600 ring-stone-200'}`}
    >
      {children}
    </button>
  )
}

/** One logged chore. Tapped, it shows who could have done it, and Undo. */
function LogEntry({ entry, task, people, open, onToggle }: { entry: LoggedChore; task?: ChoreLogTask; people: Member[]; open: boolean; onToggle: () => void }) {
  const { household } = useHousehold()
  const reassign = useReassignCompletion(household.id)
  const undo = useUndoCompletion(household.id)
  const by = people.find((m) => m.id === entry.member_id)
  const title = task?.title ?? 'A deleted chore'

  return (
    <li className="py-1.5">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 py-1 text-left">
        <ChoreIcon task={{ icon: task?.icon ?? null, title, care: task?.care }} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{title}</span>
          <span className="block text-xs text-stone-500">
            {format(new Date(entry.done_at), 'h:mm a')}
            {by ? ` · ${by.display_name}` : ''}
          </span>
        </span>
        {by && <MemberAvatar member={by} />}
      </button>
      {open && (
        <div className="mt-1 mb-1 space-y-2 rounded-2xl bg-stone-50 p-3">
          <p className="text-sm font-medium text-stone-700">Who did it?</p>
          <div className="flex flex-wrap gap-2">
            {people.map((m) => (
              <Chip key={m.id} on={m.id === entry.member_id} onClick={() => m.id !== entry.member_id && reassign.mutate({ id: entry.id, memberId: m.id })}>
                <MemberAvatar member={m} size="sm" /> {m.display_name}
              </Chip>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Undo “${title}” at ${format(new Date(entry.done_at), 'h:mm a')}?`)) undo.mutate(entry.id)
            }}
            className="text-sm font-semibold text-rose-700 underline"
          >
            Undo this entry
          </button>
          <ErrorText error={reassign.error ?? undo.error} />
        </div>
      )}
    </li>
  )
}
