import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { CHORE_AREAS, useArchiveTask, useSaveTask, useTasks, type TaskInput } from '../../core/tasks/hooks'
import { CHORE_ICON_CHOICES, guessChoreIcon } from '../../core/tasks/icons'
import { describeStatus, getStatus } from '../../core/tasks/schedule'
import type { IntervalUnit, TaskWithStatus, TimeOfDay } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { EmojiPicker } from '../../ui/EmojiPicker'
import { ErrorText } from '../../ui/ErrorText'
import { SelectField } from '../../ui/SelectField'
import { TextField } from '../../ui/TextField'
import { ChoreIcon } from './ChoreIcon'
import { effortLabel } from './labels'

const UNITS: { value: IntervalUnit; label: string }[] = [
  { value: 'days', label: 'days' },
  { value: 'weeks', label: 'weeks' },
  { value: 'months', label: 'months' },
  { value: 'years', label: 'years' },
]

const TIMES: { value: TimeOfDay; label: string }[] = [
  { value: 'any', label: 'Any time' },
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
]

const EMPTY: TaskInput = {
  title: '',
  icon: null,
  interval_value: 1,
  interval_unit: 'weeks',
  effort: 3,
  est_minutes: 15,
  time_of_day: 'any',
  show_banner: false,
  notes: null,
}

/** /chores/new adds a chore; /chores/:taskId edits one. Both return to Manage chores. */
export function ChoreFormScreen() {
  const { taskId } = useParams()
  const { household } = useHousehold()
  const tasks = useTasks(household.id, CHORE_AREAS)

  if (!taskId) return <ChoreForm initial={EMPTY} />
  if (tasks.isPending) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const task = tasks.data?.find((t) => t.id === taskId)
  // Cat chores have their own editor (kind, range, which cat).
  if (task?.area === 'cats') return <Navigate to={`/cats/task/${task.id}`} replace />
  if (!task) {
    return (
      <Card title="Chore not found">
        <Link to="/chores/manage" className="font-semibold text-brand-700 underline">
          Back to Manage chores
        </Link>
      </Card>
    )
  }
  return <ChoreForm initial={task} existing={task} />
}

function ChoreForm({ initial, existing }: { initial: TaskInput; existing?: TaskWithStatus }) {
  const { household } = useHousehold()
  const navigate = useNavigate()
  const save = useSaveTask(household.id)
  const archive = useArchiveTask(household.id)
  const members = useHouseholdMembers(household.id)
  const [form, setForm] = useState<TaskInput>({
    title: initial.title,
    icon: initial.icon,
    interval_value: initial.interval_value,
    interval_unit: initial.interval_unit,
    effort: initial.effort,
    est_minutes: initial.est_minutes,
    time_of_day: initial.time_of_day,
    show_banner: initial.show_banner,
    notes: initial.notes,
  })
  const set = <K extends keyof TaskInput>(key: K, value: TaskInput[K]) => setForm((f) => ({ ...f, [key]: value }))

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    save.mutate(
      { ...form, title: form.title?.trim() ?? '', notes: form.notes?.trim() || null, id: existing?.id },
      { onSuccess: () => navigate('/chores/manage') },
    )
  }

  const lastDoneBy = members.data?.find((m) => m.id === existing?.last_done_by)?.display_name
  const effort = form.effort ?? 3

  return (
    <>
      <Link to="/chores/manage" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Manage chores
      </Link>
      <div className="flex items-center gap-3">
        <ChoreIcon task={{ icon: form.icon ?? null, title: form.title ?? '' }} size="lg" />
        <h1 className="text-2xl font-bold">{existing ? 'Edit chore' : 'New chore'}</h1>
      </div>

      {existing && (
        <p className="text-sm text-stone-600">
          {existing.last_done_at
            ? `Last done ${new Date(existing.last_done_at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}${lastDoneBy ? ` by ${lastDoneBy}` : ''}. ${describeStatus(getStatus(existing, new Date()))}.`
            : 'Not done yet.'}
        </p>
      )}

      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <TextField
            label="Chore"
            value={form.title ?? ''}
            onChange={(e) => set('title', e.target.value)}
            placeholder="e.g. Wash bedsheets"
            required
            maxLength={80}
          />

          {/* Until you pick one, the icon is guessed from the name (core/tasks/icons.ts). */}
          <EmojiPicker
            label="Icon"
            choices={CHORE_ICON_CHOICES}
            value={form.icon || guessChoreIcon(form.title ?? '')}
            onChange={(icon) => set('icon', icon)}
          />

          <fieldset>
            <legend className="mb-1 text-sm font-medium text-stone-700">How often</legend>
            <div className="flex items-end gap-2">
              <span className="pb-3 text-stone-600">Every</span>
              <TextField
                label="Number"
                className="w-20 [&_label]:sr-only"
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                value={form.interval_value ?? 1}
                onChange={(e) => set('interval_value', Math.max(1, Number(e.target.value) || 1))}
                required
              />
              <SelectField
                label="Unit"
                className="flex-1 [&_label]:sr-only"
                options={UNITS}
                value={form.interval_unit}
                onChange={(e) => set('interval_unit', e.target.value as IntervalUnit)}
              />
            </div>
          </fieldset>

          <div>
            <label htmlFor="effort" className="mb-1 flex justify-between text-sm font-medium text-stone-700">
              <span>Effort</span>
              <span>
                {effort}/10 · {effortLabel(effort)}
              </span>
            </label>
            <input
              id="effort"
              type="range"
              min={1}
              max={10}
              step={1}
              value={effort}
              onChange={(e) => set('effort', Number(e.target.value))}
              className="w-full accent-brand-700"
            />
            <p className="mt-1 text-sm text-stone-500">1 = a few seconds, no thought. 10 = exhausting.</p>
          </div>

          <TextField
            label="About how many minutes"
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            value={form.est_minutes ?? ''}
            onChange={(e) => set('est_minutes', e.target.value ? Number(e.target.value) : null)}
          />

          <SelectField
            label="Best time"
            options={TIMES}
            value={form.time_of_day}
            onChange={(e) => set('time_of_day', e.target.value as TimeOfDay)}
          />

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={form.show_banner ?? false}
              onChange={(e) => set('show_banner', e.target.checked)}
              className="mt-1 size-5 accent-brand-700"
            />
            <span>
              <span className="block font-medium">Remind me on Home when it's overdue</span>
              <span className="block text-sm text-stone-500">For must-do chores like the litter box.</span>
            </span>
          </label>

          <div>
            <label htmlFor="notes" className="mb-1 block text-sm font-medium text-stone-700">
              Notes
            </label>
            <textarea
              id="notes"
              rows={2}
              value={form.notes ?? ''}
              onChange={(e) => set('notes', e.target.value)}
              className="block w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <Button type="submit" className="w-full" busy={save.isPending} disabled={!form.title?.trim()}>
            {existing ? 'Save changes' : 'Add chore'}
          </Button>
          <ErrorText error={save.error} />
        </form>
      </Card>

      {existing && (
        <Button
          variant="ghost"
          className="w-full text-rose-700 hover:bg-rose-50"
          busy={archive.isPending}
          onClick={() => {
            if (confirm(`Remove "${existing.title}" from the list? Its history is kept.`)) {
              archive.mutate(existing.id, { onSuccess: () => navigate('/chores/manage') })
            }
          }}
        >
          Remove chore
        </Button>
      )}
      <ErrorText error={archive.error} />
    </>
  )
}
