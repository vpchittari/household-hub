import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { format, subHours } from 'date-fns'
import { X } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { useCompleteTask } from '../../core/tasks/hooks'
import type { TaskWithStatus } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'
import { Button } from '../../ui/Button'
import { ErrorText } from '../../ui/ErrorText'

/**
 * "Who did it, and when?" for a piece of cat care or a medicine dose.
 * Defaults to you, just now: one tap on Save. `at` starts it at an earlier
 * time instead (e.g. logging yesterday's scooping).
 */
export function DoneSheet({
  task,
  heading,
  icon,
  saveLabel = 'Save',
  at,
  onClose,
  onDone,
}: {
  task: TaskWithStatus
  heading: string
  icon: ReactNode
  saveLabel?: string
  at?: Date
  onClose: () => void
  onDone: (completionId: string) => void
}) {
  const { member, household } = useHousehold()
  const members = useHouseholdMembers(household.id)
  const complete = useCompleteTask(household.id)
  const [who, setWho] = useState(member.id)
  const [when, setWhen] = useState<'now' | 'earlier'>(at ? 'earlier' : 'now')
  const [earlier, setEarlier] = useState(() => format(at ?? subHours(new Date(), 1), "yyyy-MM-dd'T'HH:mm"))
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    let doneAt: Date | undefined
    if (when === 'earlier') {
      doneAt = new Date(earlier)
      if (Number.isNaN(doneAt.getTime())) return setProblem('Pick a date and time.')
      if (doneAt > new Date()) return setProblem("That's in the future. Pick a time that's already passed.")
    }
    setProblem(null)
    complete.mutate({ taskId: task.id, memberId: who, doneAt }, { onSuccess: onDone })
  }

  const pill = (active: boolean) =>
    `inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold ring-1 transition-colors ${
      active ? 'bg-brand-50 text-brand-800 ring-brand-600' : 'bg-white text-stone-700 ring-stone-200'
    }`

  return (
    <div className="fixed inset-0 z-30 flex items-end bg-stone-900/30 backdrop-blur-[2px]" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="mx-auto w-full max-w-md space-y-4 rounded-t-3xl bg-white px-4 pt-4 shadow-xl"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}
      >
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-stone-100 text-2xl">
            {icon}
          </span>
          <p className="min-w-0 flex-1 text-lg leading-tight font-bold">{heading}</p>
          <button type="button" aria-label="Close" onClick={onClose} className="flex size-10 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100">
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-stone-700">Who?</legend>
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
              aria-label="When"
              value={earlier}
              max={format(new Date(), "yyyy-MM-dd'T'HH:mm")}
              onChange={(e) => setEarlier(e.target.value)}
              className="mt-2 block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base"
            />
          )}
        </fieldset>

        {problem && <p className="text-sm text-rose-700">{problem}</p>}
        <Button type="submit" className="w-full" busy={complete.isPending}>
          {saveLabel}
        </Button>
        <ErrorText error={complete.error} />
      </form>
    </div>
  )
}
