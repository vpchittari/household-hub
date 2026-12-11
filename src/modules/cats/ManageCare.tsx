import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { careArt } from '../../core/cats/art'
import { byCareOrder, CARE } from '../../core/cats/care'
import { DOSE_WINDOWS } from '../../core/cats/doses'
import { useCatCare, useRemoveSupply, useSaveSupply, useSetGrooming, useSupplies, type SupplyInput } from '../../core/cats/hooks'
import { countWord } from '../../core/cats/supplies'
import { useHousehold } from '../../core/household/HouseholdContext'
import { usePets } from '../../core/household/hooks'
import { useArchiveTask, useSaveTask, type TaskInput } from '../../core/tasks/hooks'
import { describeInterval } from '../../core/tasks/schedule'
import type { IntervalUnit, Pet, TaskCare, TaskWithStatus, TimeOfDay } from '../../lib/database.types'
import { ArtIcon } from '../../ui/ArtIcon'
import { PetAvatar } from '../../ui/Avatars'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { SelectField } from '../../ui/SelectField'
import { TextField } from '../../ui/TextField'

const back = (
  <Link to="/cats/manage" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
    <ChevronLeft aria-hidden className="size-4" /> Manage cat care
  </Link>
)

/** /cats/manage: everything on the Cats tab, to edit, add or stop tracking. */
export function ManageCare() {
  const { household } = useHousehold()
  const care = useCatCare(household.id)
  const supplies = useSupplies(household.id)
  const pets = usePets(household.id)
  const petName = (id: string | null) => pets.data?.find((p) => p.id === id)?.name

  const row = (to: string, icon: string, title: string, detail: string, art?: string | null) => (
    <li key={to}>
      <Link to={to} className="flex min-h-14 items-center gap-3 py-2">
        {art ? (
          <ArtIcon src={art} size={36} />
        ) : (
          <span aria-hidden className="flex w-9 justify-center text-2xl">
            {icon}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-xs text-stone-500">{detail}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 text-stone-400" />
      </Link>
    </li>
  )
  const tasks = [...(care.data ?? [])].sort(byCareOrder)
  const describe = (t: TaskWithStatus) =>
    [
      t.care === 'dose' ? `${DOSE_WINDOWS[t.time_of_day].icon} ${DOSE_WINDOWS[t.time_of_day].label}` : describeInterval(t.interval_value, t.interval_unit, t.interval_max),
      t.title.includes(petName(t.pet_id) ?? '\u0000') ? null : petName(t.pet_id),
    ]
      .filter(Boolean)
      .join(' · ')

  return (
    <>
      <Link to="/cats" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Cats
      </Link>
      <h1 className="text-2xl font-bold">Manage cat care</h1>

      <Card title="Care">
        <p className="-mt-1 mb-1 text-xs text-stone-500">These are chores too: they also show on the Chores tab.</p>
        <ul className="divide-y divide-stone-100">
          {tasks.filter((t) => t.area === 'cats').map((t) => row(`/cats/task/${t.id}`, t.icon || CARE[t.care ?? 'other'].icon, t.title, describe(t), careArt(t)))}
        </ul>
        <Link to="/cats/task/new" className="mt-2 inline-block text-sm font-semibold text-brand-700">
          + Add something to track
        </Link>
      </Card>

      <Card title="Medicine">
        <ul className="divide-y divide-stone-100">
          {tasks.filter((t) => t.area === 'meds').map((t) => row(`/cats/task/${t.id}`, t.icon || CARE[t.care ?? 'dose'].icon, t.title, describe(t), careArt(t)))}
        </ul>
        <Link to="/cats/setup?only=medicine" className="mt-2 inline-block text-sm font-semibold text-brand-700">
          + Add a medicine
        </Link>
      </Card>

      {(pets.data ?? []).length > 0 && <GroomingByCat pets={pets.data!} tasks={tasks} />}

      <Card title="Supplies">
        <ul className="divide-y divide-stone-100">
          {(supplies.data ?? []).map((s) => row(`/cats/supply/${s.id}`, s.icon || '📦', s.name, `${countWord(s.count, s.unit)} · low at ${s.low_at}`))}
        </ul>
        <Link to="/cats/supply/new" className="mt-2 inline-block text-sm font-semibold text-brand-700">
          + Add a supply
        </Link>
      </Card>
      <ErrorText error={care.error ?? supplies.error} />
    </>
  )
}

/**
 * Nails and teeth, cat by cat: tap to turn one on or off (a cat with no
 * teeth needs no brushing). Off keeps the history; on again brings it back.
 */
function GroomingByCat({ pets, tasks }: { pets: Pet[]; tasks: TaskWithStatus[] }) {
  const { household } = useHousehold()
  const setGrooming = useSetGrooming(household.id)
  const kinds = [
    { care: 'nails' as const, label: 'Nails' },
    { care: 'teeth' as const, label: 'Teeth' },
  ]
  return (
    <Card title="Grooming, cat by cat">
      <ul className="divide-y divide-stone-100">
        {pets.map((pet) => (
          <li key={pet.id} className="flex min-h-14 items-center gap-3 py-2">
            <PetAvatar pet={pet} size={36} />
            <span className="min-w-0 flex-1 truncate font-medium">{pet.name}</span>
            {kinds.map((k) => {
              const on = tasks.some((t) => t.care === k.care && t.pet_id === pet.id)
              const busy = setGrooming.isPending && setGrooming.variables?.pet.id === pet.id && setGrooming.variables.care === k.care
              const art = careArt({ care: k.care, title: '' })
              return (
                <button
                  key={k.care}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${k.label} for ${pet.name}`}
                  disabled={busy}
                  onClick={() => setGrooming.mutate({ pet, care: k.care, on: !on })}
                  className={`inline-flex min-h-10 items-center gap-1 rounded-full py-1 pr-3 pl-1.5 text-sm font-semibold ring-1 transition-colors disabled:opacity-50 ${
                    on ? 'bg-brand-50 text-brand-800 ring-brand-600' : 'bg-white text-stone-400 ring-stone-200 [&_img]:opacity-40 [&_img]:grayscale'
                  }`}
                >
                  {art ? <ArtIcon src={art} size={24} /> : null}
                  {k.label}
                </button>
              )
            })}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-stone-500">Tap to turn on or off. Turning one off keeps its history.</p>
      <ErrorText error={setGrooming.error} />
    </Card>
  )
}

const UNITS: { value: IntervalUnit; label: string }[] = [
  { value: 'days', label: 'days' },
  { value: 'weeks', label: 'weeks' },
  { value: 'months', label: 'months' },
]

/** /cats/task/:taskId and /cats/task/new */
export function CareTaskFormScreen() {
  const { taskId } = useParams()
  const { household } = useHousehold()
  const care = useCatCare(household.id)
  if (taskId !== 'new' && care.isPending) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const existing = care.data?.find((t) => t.id === taskId)
  if (taskId !== 'new' && !existing) return <p className="py-10 text-center text-stone-500">Not found.</p>
  return <CareTaskForm key={taskId} existing={existing} />
}

function CareTaskForm({ existing }: { existing?: TaskWithStatus }) {
  const { household } = useHousehold()
  const pets = usePets(household.id)
  const navigate = useNavigate()
  const [form, setForm] = useState<TaskInput>({
    title: existing?.title ?? '',
    icon: existing?.icon ?? '🐾',
    care: existing?.care ?? 'other',
    interval_value: existing?.interval_value ?? 2,
    interval_max: existing?.interval_max ?? null,
    interval_unit: existing?.interval_unit ?? 'weeks',
    time_of_day: existing?.time_of_day ?? 'any',
    pet_id: existing?.pet_id ?? null,
    show_banner: existing?.show_banner ?? false,
  })
  const isMed = form.care === 'dose' || form.care === 'reorder'
  const save = useSaveTask(household.id, isMed ? 'meds' : 'cats')
  const archive = useArchiveTask(household.id)
  const set = <K extends keyof TaskInput>(key: K, value: TaskInput[K]) => setForm((f) => ({ ...f, [key]: value }))
  const [ranged, setRanged] = useState(!!existing?.interval_max)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const value = form.interval_value ?? 1
    save.mutate(
      {
        ...form,
        title: form.title?.trim() ?? '',
        interval_max: ranged && form.interval_max && form.interval_max > value ? form.interval_max : null,
        id: existing?.id,
      },
      { onSuccess: () => navigate('/cats/manage') },
    )
  }

  return (
    <>
      {back}
      <h1 className="text-2xl font-bold">{existing ? `Edit ${existing.title}` : 'Track something new'}</h1>
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-[4.5rem_1fr] gap-2">
            <TextField label="Icon" value={form.icon ?? ''} maxLength={16} onChange={(e) => set('icon', e.target.value)} />
            <TextField label="Name" value={form.title ?? ''} maxLength={80} required onChange={(e) => set('title', e.target.value)} placeholder="e.g. Wash cat beds" />
          </div>
          <SelectField
            label="Kind"
            value={form.care ?? 'other'}
            onChange={(e) => set('care', e.target.value as TaskCare)}
            options={(Object.keys(CARE) as TaskCare[]).map((k) => ({ value: k, label: `${CARE[k].icon} ${CARE[k].label}` }))}
          />
          {form.care === 'dose' ? (
            <SelectField
              label="When"
              value={form.time_of_day ?? 'any'}
              onChange={(e) => set('time_of_day', e.target.value as TimeOfDay)}
              options={(Object.keys(DOSE_WINDOWS) as TimeOfDay[]).map((k) => ({ value: k, label: `${DOSE_WINDOWS[k].icon} ${DOSE_WINDOWS[k].label}` }))}
            />
          ) : (
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-stone-700">How often</legend>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span>Every</span>
                <input aria-label="Every (from)" type="number" min={1} max={365} value={form.interval_value ?? 1} onChange={(e) => set('interval_value', Math.max(1, Number(e.target.value) || 1))} className="min-h-10 w-16 rounded-xl border border-stone-300 px-2 text-center text-base" />
                {ranged && (
                  <>
                    <span>to</span>
                    <input aria-label="Every (to)" type="number" min={1} max={365} value={form.interval_max ?? (form.interval_value ?? 1) + 1} onChange={(e) => set('interval_max', Math.max(1, Number(e.target.value) || 1))} className="min-h-10 w-16 rounded-xl border border-stone-300 px-2 text-center text-base" />
                  </>
                )}
                <select aria-label="Unit" value={form.interval_unit} onChange={(e) => set('interval_unit', e.target.value as IntervalUnit)} className="min-h-10 rounded-xl border border-stone-300 bg-white px-2 text-base">
                  {UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
              <label className="mt-2 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={ranged} onChange={(e) => setRanged(e.target.checked)} className="size-5 accent-brand-700" />
                A range (e.g. every 3 to 4 weeks)
              </label>
            </fieldset>
          )}
          <SelectField
            label="Which cat"
            value={form.pet_id ?? ''}
            onChange={(e) => set('pet_id', e.target.value || null)}
            options={[{ value: '', label: 'All of them / none' }, ...(pets.data ?? []).map((p) => ({ value: p.id, label: p.name }))]}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!form.show_banner} onChange={(e) => set('show_banner', e.target.checked)} className="size-5 accent-brand-700" />
            Show its own banner on Home when it's due
          </label>
          <Button type="submit" className="w-full" busy={save.isPending} disabled={!form.title?.trim()}>
            Save
          </Button>
          <ErrorText error={save.error} />
        </form>
      </Card>
      {existing && (
        <>
          <Button
            variant="ghost"
            className="w-full text-rose-700 hover:bg-rose-50"
            busy={archive.isPending}
            onClick={() => confirm(`Stop tracking "${existing.title}"? Its history is kept.`) && archive.mutate(existing.id, { onSuccess: () => navigate('/cats/manage') })}
          >
            Stop tracking
          </Button>
          <ErrorText error={archive.error} />
        </>
      )}
    </>
  )
}

/** /cats/supply/:supplyId and /cats/supply/new */
export function SupplyFormScreen() {
  const { supplyId } = useParams()
  const { household } = useHousehold()
  const supplies = useSupplies(household.id)
  if (supplyId !== 'new' && supplies.isPending) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const existing = supplies.data?.find((s) => s.id === supplyId)
  if (supplyId !== 'new' && !existing) return <p className="py-10 text-center text-stone-500">Not found.</p>
  return <SupplyForm key={supplyId} existing={existing} />
}

function SupplyForm({ existing }: { existing?: SupplyInput & { id: string } }) {
  const { household } = useHousehold()
  const save = useSaveSupply(household.id)
  const remove = useRemoveSupply(household.id)
  const navigate = useNavigate()
  const [form, setForm] = useState<SupplyInput>({
    name: existing?.name ?? '',
    icon: existing?.icon ?? '📦',
    unit: existing?.unit ?? 'bag',
    unit_note: existing?.unit_note ?? null,
    count: existing?.count ?? 1,
    low_at: existing?.low_at ?? 1,
    lasts_days: existing?.lasts_days ?? null,
  })
  const set = <K extends keyof SupplyInput>(key: K, value: SupplyInput[K]) => setForm((f) => ({ ...f, [key]: value }))
  const int = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Number(v) || 0))

  return (
    <>
      {back}
      <h1 className="text-2xl font-bold">{existing ? `Edit ${existing.name}` : 'New supply'}</h1>
      <Card>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate({ ...form, name: form.name.trim(), unit: form.unit.trim() || 'bag', id: existing?.id }, { onSuccess: () => navigate('/cats/manage') })
          }}
        >
          <div className="grid grid-cols-[4.5rem_1fr] gap-2">
            <TextField label="Icon" value={form.icon ?? ''} maxLength={16} onChange={(e) => set('icon', e.target.value)} />
            <TextField label="Name" value={form.name} maxLength={40} required onChange={(e) => set('name', e.target.value)} placeholder="e.g. Cat treats" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <TextField label="One is a…" value={form.unit} maxLength={20} onChange={(e) => set('unit', e.target.value)} placeholder="bag, box, case" />
            <TextField label="Each holds (optional)" value={form.unit_note ?? ''} maxLength={40} onChange={(e) => set('unit_note', e.target.value || null)} placeholder="e.g. 12 cans" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <TextField label="How many now" type="number" inputMode="numeric" min={0} max={999} value={form.count} onChange={(e) => set('count', int(e.target.value, 0, 999))} />
            <TextField label="Low at" type="number" inputMode="numeric" min={0} max={99} value={form.low_at} onChange={(e) => set('low_at', int(e.target.value, 0, 99))} />
            <TextField
              label="One lasts (days)"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              value={form.lasts_days ?? ''}
              onChange={(e) => set('lasts_days', e.target.value ? int(e.target.value, 1, 365) : null)}
            />
          </div>
          <p className="text-xs text-stone-500">"Low at 1" means it's time to buy when you're on the last one. It goes on the shopping list then.</p>
          <Button type="submit" className="w-full" busy={save.isPending} disabled={!form.name.trim()}>
            Save
          </Button>
          <ErrorText error={save.error} />
        </form>
      </Card>
      {existing && (
        <Button
          variant="ghost"
          className="w-full text-rose-700 hover:bg-rose-50"
          busy={remove.isPending}
          onClick={() => confirm(`Stop tracking ${existing.name}?`) && remove.mutate(existing.id, { onSuccess: () => navigate('/cats/manage') })}
        >
          Stop tracking
        </Button>
      )}
    </>
  )
}
