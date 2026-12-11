import { useCallback, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Settings2 } from 'lucide-react'
import { CARE, careLevel, LEVELS, needsAttention } from '../../core/cats/care'
import { doseState } from '../../core/cats/doses'
import { useCatCare, useDoseLogs, useSupplies } from '../../core/cats/hooks'
import { supplyLevel } from '../../core/cats/supplies'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers, usePets } from '../../core/household/hooks'
import { useUndoCompletion } from '../../core/tasks/hooks'
import { describeInterval } from '../../core/tasks/schedule'
import type { TaskWithStatus } from '../../lib/database.types'
import { PetAvatar } from '../../ui/Avatars'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { CareTile } from './CareTile'
import { DoneSheet } from './DoneSheet'
import { groupMedicines, MedicineCard } from './MedicineCard'
import { SupplyRow } from './SupplyRow'

const SECTIONS: { key: 'litter' | 'feeding' | 'grooming' | 'other'; title: string }[] = [
  { key: 'litter', title: '🧹 Litter boxes' },
  { key: 'feeding', title: '💧 Water & plates' },
  { key: 'grooming', title: '✂️ Grooming' },
  { key: 'other', title: '🐾 Other' },
]

/**
 * The Cats tab: everything the cats need, coloured so it's clear at a glance
 * what's fine (green), coming up (yellow), due (orange) or overdue (red).
 */
export function CatsScreen() {
  const { household } = useHousehold()
  const care = useCatCare(household.id)
  const supplies = useSupplies(household.id)
  const pets = usePets(household.id)
  const members = useHouseholdMembers(household.id)
  const undo = useUndoCompletion(household.id)
  const [logging, setLogging] = useState<TaskWithStatus | null>(null)
  const [toast, setToast] = useState<{ message: string; completionId: string } | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  const now = new Date()
  const tasks = care.data ?? []
  const catTasks = tasks.filter((t) => t.area === 'cats')
  const medicines = groupMedicines(tasks.filter((t) => t.area === 'meds'), pets.data ?? [])
  const doseIds = medicines.flatMap((m) => m.doses.map((d) => d.id))
  const logs = useDoseLogs(household.id, doseIds)
  const memberList = members.data ?? []

  if (care.isPending || supplies.isPending) return <p className="py-10 text-center text-stone-500">Loading…</p>

  const nothingYet = tasks.length === 0 && (supplies.data ?? []).length === 0
  if (nothingYet) return <Welcome />

  // What needs attention, for the summary at the top.
  const attention = [
    ...catTasks.filter((t) => needsAttention(careLevel(t, now))).map((t) => t.title),
    ...medicines.flatMap((m) => m.doses.filter((d) => ['due', 'late'].includes(doseState(d.time_of_day, d.last_done_at, now))).map(() => `${m.name} dose`)),
    ...medicines.filter((m) => m.reorder && needsAttention(careLevel(m.reorder, now))).map((m) => `Reorder ${m.name}`),
    ...(supplies.data ?? []).filter((s) => supplyLevel(s) !== 'good').map((s) => s.name),
  ]

  const labelOf = (t: TaskWithStatus) => t.title
  const sectionOf = (t: TaskWithStatus) => CARE[t.care ?? 'other'].section as (typeof SECTIONS)[number]['key']

  return (
    <>
      <div className="flex items-start justify-between pt-2">
        <div>
          <h1 className="text-2xl font-bold">Cats 🐾</h1>
          <div className="mt-1 flex -space-x-1">
            {(pets.data ?? []).map((p) => (
              <span key={p.id} title={p.name} className="rounded-full bg-white p-0.5 ring-2 ring-white">
                <PetAvatar pet={p} size={30} />
              </span>
            ))}
          </div>
        </div>
        <Link to="/cats/manage" className="inline-flex min-h-10 items-center gap-1 rounded-full bg-white px-3 text-sm font-semibold text-stone-700 ring-1 ring-stone-200">
          <Settings2 aria-hidden className="size-4" /> Manage
        </Link>
      </div>

      <div
        role="status"
        className={`rounded-3xl px-4 py-3 ring-1 ${attention.length ? 'bg-orange-50 text-orange-950 ring-orange-200' : 'bg-emerald-50 text-emerald-900 ring-emerald-200'}`}
      >
        <p className="font-bold">{attention.length ? `⚠️ ${attention.length} need${attention.length === 1 ? 's' : ''} attention` : '✨ All good. Happy cats!'}</p>
        {attention.length > 0 && <p className="text-sm">{attention.join(' · ')}</p>}
      </div>
      <Legend />

      {medicines.map((m) => (
        <MedicineCard
          key={m.key}
          med={m}
          members={memberList}
          logs={logs.data ?? []}
          now={now}
          onLogged={(completionId, message) => setToast({ completionId, message })}
        />
      ))}

      {SECTIONS.map((section) => {
        const these = catTasks.filter((t) => sectionOf(t) === section.key)
        if (!these.length) return null
        const first = these[0]
        const sameInterval = these.every((t) => t.interval_value === first.interval_value && t.interval_max === first.interval_max && t.interval_unit === first.interval_unit)
        return (
          <Section key={section.key} title={section.title} subtitle={sameInterval ? describeInterval(first.interval_value, first.interval_unit, first.interval_max) : undefined}>
            <div className={`grid gap-2 ${these.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {these.map((t) => (
                <CareTile
                  key={t.id}
                  task={t}
                  label={labelOf(t)}
                  interval={sameInterval ? undefined : describeInterval(t.interval_value, t.interval_unit, t.interval_max)}
                  pet={section.key === 'grooming' ? pets.data?.find((p) => p.id === t.pet_id) : undefined}
                  members={memberList}
                  now={now}
                  onTap={() => setLogging(t)}
                />
              ))}
            </div>
          </Section>
        )
      })}

      {(supplies.data ?? []).length > 0 && (
        <Section title="🛍️ Supplies" subtitle="Goes on the shopping list when you're on the last one">
          <ul className="space-y-2">
            {supplies.data!.map((s) => (
              <SupplyRow key={s.id} supply={s} now={now} />
            ))}
          </ul>
        </Section>
      )}
      <ErrorText error={care.error ?? supplies.error ?? logs.error} />

      {logging && (
        <DoneSheet
          task={logging}
          heading={logging.title}
          icon={logging.icon || CARE[logging.care ?? 'other'].icon}
          saveLabel="✓ Done"
          onClose={() => setLogging(null)}
          onDone={(completionId) => {
            setToast({ completionId, message: `${logging.title}: done ✨` })
            setLogging(null)
          }}
        />
      )}
      {toast && (
        <Toast
          message={toast.message}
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

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 px-1">
        <h2 className="font-bold">{title}</h2>
        {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
      </div>
      {children}
    </section>
  )
}

/** What the colours mean. */
function Legend() {
  return (
    <ul aria-label="What the colours mean" className="flex flex-wrap gap-1.5 text-xs">
      {(['good', 'soon', 'due', 'overdue'] as const).map((l) => (
        <li key={l} className={`rounded-full px-2 py-0.5 font-semibold ring-1 ${LEVELS[l].tile} ${LEVELS[l].text}`}>
          {LEVELS[l].emoji} {l === 'good' ? 'Good' : LEVELS[l].label}
        </li>
      ))}
    </ul>
  )
}

function Welcome() {
  return (
    <>
      <h1 className="pt-2 text-2xl font-bold">Cats 🐾</h1>
      <div className="rounded-3xl bg-white p-5 text-center shadow-soft ring-1 ring-stone-900/5">
        <p className="text-5xl" aria-hidden>
          🐈
        </p>
        <p className="mt-2 font-bold">Set up cat care</p>
        <p className="mt-1 text-sm text-stone-600">
          Litter boxes, the water fountain, plates, nails and teeth, medicine, and litter and food supplies. All in one place, coloured by
          what needs doing.
        </p>
        <Link to="/cats/setup" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-5 font-semibold text-white">
          Start
        </Link>
      </div>
    </>
  )
}
