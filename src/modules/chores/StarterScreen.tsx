import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useAddTasks, useTasks } from '../../core/tasks/hooks'
import { describeInterval } from '../../core/tasks/schedule'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { STARTER_CHORES } from './starterChores'

/** Tick the common chores you want; untick the rest. Everything stays editable. */
export function StarterScreen() {
  const { household } = useHousehold()
  const navigate = useNavigate()
  const tasks = useTasks(household.id)
  const add = useAddTasks(household.id)

  // Hide starters you already have (same title, ignoring case).
  const existing = new Set((tasks.data ?? []).map((t) => t.title.trim().toLowerCase()))
  const available = STARTER_CHORES.filter((c) => !existing.has(c.title!.toLowerCase()))
  const [unticked, setUnticked] = useState<Set<string>>(new Set())
  const chosen = available.filter((c) => !unticked.has(c.title!))

  function toggle(title: string) {
    setUnticked((prev) => {
      const next = new Set(prev)
      if (next.has(title)) next.delete(title)
      else next.add(title)
      return next
    })
  }

  return (
    <>
      <Link to="/chores" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Chores
      </Link>
      <h1 className="text-2xl font-bold">Starter chores</h1>
      <p className="text-stone-600">Untick any you don't need. You can change how often and the effort later.</p>

      {tasks.isSuccess && available.length === 0 ? (
        <Card>
          <p className="text-stone-600">You already have all of them.</p>
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-stone-100">
            {available.map((c) => (
              <li key={c.title}>
                <label className="flex items-center gap-3 py-3">
                  <input
                    type="checkbox"
                    checked={!unticked.has(c.title!)}
                    onChange={() => toggle(c.title!)}
                    className="size-5 accent-brand-700"
                  />
                  <span className="flex-1">
                    <span className="block font-medium">{c.title}</span>
                    <span className="block text-sm text-stone-500">
                      {describeInterval(c.interval_value!, c.interval_unit!)} · Effort {c.effort}/10 · {c.est_minutes} min
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {available.length > 0 && (
        <Button
          className="w-full"
          busy={add.isPending}
          disabled={chosen.length === 0}
          onClick={() => add.mutate(chosen, { onSuccess: () => navigate('/chores') })}
        >
          Add {chosen.length} {chosen.length === 1 ? 'chore' : 'chores'}
        </Button>
      )}
      <ErrorText error={add.error ?? tasks.error} />
    </>
  )
}
