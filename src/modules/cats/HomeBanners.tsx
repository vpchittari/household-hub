import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { careLevel } from '../../core/cats/care'
import { DOSE_WINDOWS, doseState, showReorder } from '../../core/cats/doses'
import { useCatCare, useSupplies } from '../../core/cats/hooks'
import { supplyLevel } from '../../core/cats/supplies'
import { useHousehold } from '../../core/household/HouseholdContext'
import { usePets } from '../../core/household/hooks'
import { useCompleteTask, useUndoCompletion } from '../../core/tasks/hooks'
import { Toast } from '../../ui/Toast'

/**
 * Cats on Home: a banner for each medicine dose that's due (one tap: given),
 * then one banner for a medicine to reorder or the last bag of food. Cat
 * cleaning and grooming are chores, so they're in the Chores card on Home.
 */
export default function CatsHomeBanners() {
  const { household, member } = useHousehold()
  const care = useCatCare(household.id)
  const supplies = useSupplies(household.id)
  const pets = usePets(household.id)
  const complete = useCompleteTask(household.id)
  const undo = useUndoCompletion(household.id)
  const [toast, setToast] = useState<{ message: string; id: string } | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  const now = new Date()
  const tasks = care.data ?? []
  const dosesDue = tasks
    .filter((t) => t.care === 'dose')
    .map((t) => ({ task: t, state: doseState(t.time_of_day, t.last_done_at, now) }))
    .filter((d) => d.state === 'due' || d.state === 'late')

  const others = [
    ...tasks
      .filter((t) => t.care === 'reorder' && t.last_done_at && showReorder(t, now))
      .map((t) => ({ name: t.title, level: careLevel(t, now) === 'overdue' ? ('overdue' as const) : ('due' as const) })),
    ...(supplies.data ?? [])
      .filter((s) => supplyLevel(s) !== 'good')
      .map((s) => ({ name: supplyLevel(s) === 'out' ? `Out of ${s.name.toLowerCase()}` : `Last ${s.unit} of ${s.name.toLowerCase()}`, level: supplyLevel(s) === 'out' ? ('overdue' as const) : ('due' as const) })),
  ]
  const urgent = others.some((o) => o.level === 'overdue')

  if (!dosesDue.length && !others.length && !toast) return null

  return (
    <>
      {dosesDue.map(({ task, state }) => {
        const pet = pets.data?.find((p) => p.id === task.pet_id)
        const w = DOSE_WINDOWS[task.time_of_day]
        return (
          <div key={task.id} role="status" className={`flex items-center gap-3 rounded-3xl p-3 ring-1 ${state === 'late' ? 'bg-rose-50 ring-rose-300' : 'bg-violet-50 ring-violet-200'}`}>
            <Link to="/cats" className="flex min-w-0 flex-1 items-center gap-3">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl">
                💊
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">
                  {w.icon} {w.label} dose{pet ? ` for ${pet.name}` : ''}
                </span>
                <span className={`block text-xs ${state === 'late' ? 'font-semibold text-rose-700' : 'text-violet-800'}`}>
                  {task.title}
                  {state === 'late' ? ' · late' : ''}
                </span>
              </span>
            </Link>
            <button
              type="button"
              disabled={complete.isPending}
              onClick={() =>
                complete.mutate({ taskId: task.id, memberId: member.id }, { onSuccess: (id) => setToast({ id, message: `${w.label} dose given 💊` }) })
              }
              className="min-h-10 shrink-0 rounded-full bg-violet-600 px-4 text-sm font-bold text-white active:scale-95"
            >
              ✓ Given
            </button>
          </div>
        )
      })}

      {others.length > 0 && (
        <Link
          to="/cats"
          className={`flex items-center gap-3 rounded-3xl px-4 py-3 ring-1 transition-transform active:scale-[0.98] ${urgent ? 'bg-rose-50 ring-rose-200' : 'bg-orange-50 ring-orange-200'}`}
        >
          <span aria-hidden className="text-2xl">
            🐾
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-sm font-bold ${urgent ? 'text-rose-900' : 'text-orange-950'}`}>Cats need · {others.length}</span>
            <span className={`block truncate text-sm ${urgent ? 'text-rose-800' : 'text-orange-900'}`}>{others.map((o) => o.name).join(', ')}</span>
          </span>
        </Link>
      )}

      {toast && (
        <Toast
          message={toast.message}
          actionLabel="Undo"
          onAction={() => {
            undo.mutate(toast.id)
            setToast(null)
          }}
          onClose={closeToast}
        />
      )}
    </>
  )
}
