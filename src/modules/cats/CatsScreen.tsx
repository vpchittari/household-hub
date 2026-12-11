import { useCallback, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Settings2 } from 'lucide-react'
import { careArt } from '../../core/cats/art'
import { byCareOrder, CARE } from '../../core/cats/care'
import { useCatCare, useRecentLogs, useSupplies } from '../../core/cats/hooks'
import { isAutomaticBox } from '../../core/cats/setup'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers, usePets } from '../../core/household/hooks'
import { useUndoCompletion } from '../../core/tasks/hooks'
import { describeInterval } from '../../core/tasks/schedule'
import type { TaskWithStatus } from '../../lib/database.types'
import { ArtIcon } from '../../ui/ArtIcon'
import { PetAvatar } from '../../ui/Avatars'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { CareList } from './CareList'
import { DoneSheet } from './DoneSheet'
import { groupMedicines, MedicineCard } from './MedicineCard'
import { ScoopCard } from './ScoopCard'
import { SupplyRow } from './SupplyRow'

/**
 * The Cats tab, top to bottom: medicine, daily scooping (who did it which
 * day), litter box deep cleans, water, plates & feeder, grooming (each cat's
 * nails and teeth), and supplies. Calm by default: only ⏳ Soon and ⚠️ Due stand out.
 * The cleaning and grooming here are chores too, so they're on the Chores
 * tab as well.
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
  const onLogged = useCallback((completionId: string, message: string) => setToast({ completionId, message }), [])

  const now = new Date()
  const tasks = care.data ?? []
  const catTasks = tasks.filter((t) => t.area === 'cats').sort(byCareOrder)
  const scoops = catTasks.filter((t) => t.care === 'scoop')
  const litter = catTasks.filter((t) => CARE[t.care ?? 'other'].section === 'litter')
  const inSection = (s: string) => catTasks.filter((t) => CARE[t.care ?? 'other'].section === s)
  const feeding = inSection('feeding')
  const grooming = inSection('grooming')
  const other = inSection('other')
  const medicines = groupMedicines(tasks.filter((t) => t.area === 'meds'), pets.data ?? [])
  const logIds = [...medicines.flatMap((m) => m.doses.map((d) => d.id)), ...scoops.map((s) => s.id)]
  const logs = useRecentLogs(household.id, logIds)
  const memberList = members.data ?? []

  if (care.isPending || supplies.isPending) return <p className="py-10 text-center text-stone-500">Loading…</p>

  const nothingYet = tasks.length === 0 && (supplies.data ?? []).length === 0
  if (nothingYet) return <Welcome />

  const litterSubtitle = litterHeading(litter)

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

      {medicines.map((m) => (
        <MedicineCard key={m.key} med={m} members={memberList} logs={logs.data ?? []} now={now} onLogged={onLogged} />
      ))}

      {scoops.map((t) => (
        <ScoopCard key={t.id} task={t} members={memberList} logs={logs.data ?? []} now={now} onLogged={onLogged} />
      ))}

      <CareList title="🧽 Litter boxes" subtitle={litterSubtitle} tasks={litter} now={now} onTap={setLogging} />
      <CareList title="💧 Water, plates & feeder" tasks={feeding} now={now} onTap={setLogging} />
      <CareList title="✂️ Grooming" subtitle={sharedInterval(grooming) ?? undefined} tasks={grooming} pets={pets.data ?? []} now={now} onTap={setLogging} />
      <CareList title="🐾 Other" tasks={other} now={now} onTap={setLogging} />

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
          icon={careArt(logging) ? <ArtIcon src={careArt(logging)!} size={40} /> : logging.icon || CARE[logging.care ?? 'other'].icon}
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

/** "Every 3–4 weeks" when every task in the list repeats the same way, so it's said once in the heading. */
function sharedInterval(tasks: TaskWithStatus[]): string | null {
  if (!tasks.length) return null
  const [first] = tasks
  const same = tasks.every((t) => t.interval_value === first.interval_value && t.interval_max === first.interval_max && t.interval_unit === first.interval_unit)
  return same ? describeInterval(first.interval_value, first.interval_unit, first.interval_max) : null
}

/** "Deep clean every 3–4 weeks · automatic every month" (the self-cleaning box has its own schedule). */
function litterHeading(boxes: TaskWithStatus[]): string | undefined {
  const regular = sharedInterval(boxes.filter((b) => !isAutomaticBox(b.title)))
  const auto = sharedInterval(boxes.filter((b) => isAutomaticBox(b.title)))
  const parts = [regular && `Deep clean ${regular.toLowerCase()}`, auto && `${regular ? 'automatic' : 'Automatic: deep clean'} ${auto.toLowerCase()}`].filter(Boolean)
  return parts.length ? parts.join(' · ') : undefined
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
          Daily scooping, litter box deep cleans, the water fountain, plates, the feeder, nails and teeth, medicine, and litter and food
          supplies. All in one place.
        </p>
        <Link to="/cats/setup" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-5 font-semibold text-white">
          Start
        </Link>
      </div>
    </>
  )
}
