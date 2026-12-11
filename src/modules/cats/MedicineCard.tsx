import { useState } from 'react'
import { differenceInCalendarDays, format } from 'date-fns'
import { careLevel, LEVELS } from '../../core/cats/care'
import { DOSE_WINDOWS, doseHistory, doseState, type DoseLog, type DoseState } from '../../core/cats/doses'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useUndoCompletion } from '../../core/tasks/hooks'
import { describeStatus, getStatus, nextDue } from '../../core/tasks/schedule'
import type { Member, Pet, TaskWithStatus } from '../../lib/database.types'
import { MemberAvatar, PetAvatar } from '../../ui/Avatars'
import { DoneSheet } from './DoneSheet'

export type Medicine = { key: string; name: string; pet?: Pet; doses: TaskWithStatus[]; reorder?: TaskWithStatus }

/** Group medicine tasks: doses with the same name and cat, plus their "Reorder …" task. */
export function groupMedicines(meds: TaskWithStatus[], pets: Pet[]): Medicine[] {
  const order = { morning: 0, any: 1, evening: 2 }
  const groups = new Map<string, Medicine>()
  for (const t of meds.filter((m) => m.care === 'dose')) {
    const key = `${t.pet_id ?? ''}|${t.title}`
    const g = groups.get(key) ?? { key, name: t.title, pet: pets.find((p) => p.id === t.pet_id), doses: [] }
    g.doses.push(t)
    groups.set(key, g)
  }
  for (const t of meds.filter((m) => m.care === 'reorder')) {
    const name = t.title.replace(/^Reorder\s+/i, '')
    const key = `${t.pet_id ?? ''}|${name}`
    const g = groups.get(key) ?? { key, name, pet: pets.find((p) => p.id === t.pet_id), doses: [] }
    g.reorder = t
    groups.set(key, g)
  }
  for (const g of groups.values()) g.doses.sort((a, b) => order[a.time_of_day] - order[b.time_of_day])
  return [...groups.values()]
}

const DOSE_STYLE: Record<DoseState, string> = {
  given: 'bg-emerald-50 ring-emerald-200',
  later: 'bg-stone-50 ring-stone-200',
  due: 'bg-orange-50 ring-orange-300',
  late: 'bg-rose-50 ring-rose-300',
}

/**
 * A medicine: today's doses (given by whom, at what time, or still to give),
 * the last week at a glance, and when to reorder. Both phones see the same
 * thing, so a dose is never given twice.
 */
export function MedicineCard({ med, members, logs, now, onLogged }: { med: Medicine; members: Member[]; logs: DoseLog[]; now: Date; onLogged: (id: string, what: string) => void }) {
  const [giving, setGiving] = useState<TaskWithStatus | null>(null)
  const [reordering, setReordering] = useState(false)
  const history = doseHistory(med.doses, logs, now)
  const memberOf = (id?: string | null) => members.find((m) => m.id === id)

  return (
    <section aria-label={`Medicine: ${med.name}`} className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5">
      <div className="mb-3 flex items-center gap-3">
        <span aria-hidden className="flex size-11 items-center justify-center rounded-2xl bg-violet-100 text-2xl">
          💊
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">{med.name}</h2>
          {med.pet && <p className="text-sm text-stone-500">for {med.pet.name}</p>}
        </div>
        {med.pet && <PetAvatar pet={med.pet} size={40} />}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {med.doses.map((dose) => {
          const state = doseState(dose.time_of_day, dose.last_done_at, now)
          const w = DOSE_WINDOWS[dose.time_of_day]
          const by = memberOf(dose.last_done_by)
          return (
            <DoseButton
              key={dose.id}
              state={state}
              icon={w.icon}
              label={w.label}
              detail={
                state === 'given' && dose.last_done_at
                  ? `${format(new Date(dose.last_done_at), 'h:mm a')}${by ? ` · ${by.display_name}` : ''}`
                  : state === 'later'
                    ? `From ${format(new Date(2000, 0, 1, w.from), 'h a')}`
                    : state === 'late'
                      ? 'Late: give now'
                      : 'Give now'
              }
              lastLog={state === 'given' ? logs.find((l) => l.task_id === dose.id) : undefined}
              onGive={() => setGiving(dose)}
            />
          )
        })}
      </div>

      {med.doses.length > 0 && (
        <div className="mt-3" aria-label="The last 7 days">
          <div className="grid grid-cols-[3.5rem_repeat(7,1fr)] items-center gap-y-1 text-center text-[11px] text-stone-500">
            <span />
            {history.map((d) => (
              <span key={d.label + d.day.toISOString()} className={d.label === 'Today' ? 'font-bold text-stone-700' : ''}>
                {d.label === 'Today' ? 'Today' : d.label}
              </span>
            ))}
            {med.doses.map((dose, row) => (
              <DoseRow key={dose.id} label={`${DOSE_WINDOWS[dose.time_of_day].icon} ${DOSE_WINDOWS[dose.time_of_day].label.slice(0, 3)}`} cells={history.map((d) => d.slots[row])} memberOf={memberOf} />
            ))}
          </div>
        </div>
      )}

      {med.reorder && <ReorderRow task={med.reorder} now={now} onTap={() => setReordering(true)} />}

      {giving && (
        <DoneSheet
          task={giving}
          heading={`${DOSE_WINDOWS[giving.time_of_day].label} dose of ${med.name}${med.pet ? ` for ${med.pet.name}` : ''}`}
          icon="💊"
          saveLabel="✓ Given"
          onClose={() => setGiving(null)}
          onDone={(id) => {
            setGiving(null)
            onLogged(id, `${DOSE_WINDOWS[giving.time_of_day].label} dose given 💊`)
          }}
        />
      )}
      {reordering && med.reorder && (
        <DoneSheet
          task={med.reorder}
          heading={`Reordered ${med.name}`}
          icon="🔁"
          saveLabel="✓ Reordered"
          onClose={() => setReordering(false)}
          onDone={(id) => {
            setReordering(false)
            onLogged(id, 'Reorder logged 🔁')
          }}
        />
      )}
    </section>
  )
}

function DoseButton({
  state,
  icon,
  label,
  detail,
  lastLog,
  onGive,
}: {
  state: DoseState
  icon: string
  label: string
  detail: string
  lastLog?: DoseLog
  onGive: () => void
}) {
  const [confirmUndo, setConfirmUndo] = useState(false)
  const { household } = useHousehold()
  const { mutate: undo, isPending } = useUndoCompletion(household.id)
  const given = state === 'given'
  return (
    <div className={`rounded-2xl p-3 ring-1 ${DOSE_STYLE[state]}`}>
      <button
        type="button"
        onClick={() => (given ? setConfirmUndo((c) => !c) : onGive())}
        aria-label={given ? `${label} dose given. ${detail}` : `Give ${label.toLowerCase()} dose`}
        className="flex w-full items-center gap-2 text-left"
      >
        <span aria-hidden className="text-2xl">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">
            {label}
            {given && <span className="text-emerald-700"> ✓</span>}
          </span>
          <span className={`block truncate text-xs ${state === 'late' ? 'font-semibold text-rose-700' : state === 'due' ? 'font-semibold text-orange-700' : 'text-stone-500'}`}>{detail}</span>
        </span>
      </button>
      {given && confirmUndo && (
        <div className="mt-2 border-t border-emerald-200 pt-2 text-xs text-stone-600">
          Already given today, so no second dose.{' '}
          {lastLog?.id && (
            <button type="button" disabled={isPending} onClick={() => lastLog.id && undo(lastLog.id)} className="font-semibold text-rose-700 underline">
              Undo, it wasn't given
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function DoseRow({
  label,
  cells,
  memberOf,
}: {
  label: string
  cells: { state: 'given' | 'missed' | 'later'; by?: string; at?: string }[]
  memberOf: (id?: string | null) => Member | undefined
}) {
  return (
    <>
      <span className="text-left font-semibold text-stone-600">{label}</span>
      {cells.map((c, i) => {
        const m = memberOf(c.by)
        return (
          <span key={i} className="flex justify-center">
            {c.state === 'given' && m ? (
              <span title={`${m.display_name}${c.at ? ` at ${format(new Date(c.at), 'h:mm a')}` : ''}`}>
                <MemberAvatar member={m} size="sm" />
              </span>
            ) : c.state === 'given' ? (
              <span className="flex size-6 items-center justify-center rounded-full bg-emerald-500 text-white">✓</span>
            ) : c.state === 'missed' ? (
              <span aria-label="missed" className="flex size-6 items-center justify-center rounded-full bg-rose-100 font-bold text-rose-600">
                ✕
              </span>
            ) : (
              <span aria-label="later" className="size-6 rounded-full border-2 border-dashed border-stone-300" />
            )}
          </span>
        )
      })}
    </>
  )
}

function ReorderRow({ task, now, onTap }: { task: TaskWithStatus; now: Date; onTap: () => void }) {
  const level = careLevel(task, now)
  const style = LEVELS[level]
  const status = getStatus(task, now)
  let text: string
  if (status.kind === 'never') text = 'Tap when you order it'
  else if (status.kind === 'upcoming' || status.kind === 'done-today') {
    // "Ordered Dec 12 · reorder in 14–21 days"
    const last = new Date(task.last_done_at!)
    const from = differenceInCalendarDays(nextDue(last, task.interval_value, task.interval_unit), now)
    const to = differenceInCalendarDays(nextDue(last, task.interval_max ?? task.interval_value, task.interval_unit), now)
    text = `Ordered ${format(last, 'MMM d')} · reorder in ${from === to ? from : `${from}–${to}`} days`
  } else text = describeStatus(status).replace(/^Due/, 'Reorder now')
  return (
    <button type="button" onClick={onTap} className={`mt-3 flex w-full items-center gap-3 rounded-2xl p-3 text-left ring-1 ${style.tile}`}>
      <span aria-hidden className="text-2xl">
        🔁
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">Reorder</span>
        <span className={`block text-xs font-semibold ${style.text}`}>{text}</span>
      </span>
      <span aria-hidden className={`rounded-full px-2 py-0.5 text-xs font-bold ${style.badge}`}>
        {style.emoji}
      </span>
    </button>
  )
}
