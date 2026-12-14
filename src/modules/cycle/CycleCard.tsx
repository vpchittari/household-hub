import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { useHousehold } from '../../core/household/HouseholdContext'
import { isLogged, useCycle, useDeletePeriod, useStartPeriod, useToggleDay } from '../../core/cycle/hooks'
import { LATE_TIP, PERIOD_STARTED_TIP, PHASES, tipFor } from '../../core/cycle/phases'
import { cycleStats, cycleToday, type CycleToday } from '../../core/cycle/predict'
import { PERIOD_QUICK, symptomInfo } from '../../core/cycle/symptoms'
import { ymd } from '../../core/notes/dates'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { Sheet } from '../../ui/Sheet'
import { SymptomChips } from './DayLog'

const nice = (d: string) => format(parseISO(d), 'EEE MMM d')
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

type Action = { kind: 'period' } | { kind: 'ovulation' } | { kind: 'sex' } | { kind: 'symptoms' } | { kind: 'symptom'; key: string }

/**
 * Bottom of Home: where you are in the cycle. The card's look follows the
 * phase (core/cycle/phases.ts): a night sky for the period, spring for the
 * follicular phase, sunshine for ovulation, pink for the luteal phase, and a
 * light red veil when the period is late.
 *
 * Icon buttons: a tap logs today; holding one picks another day. During a
 * period the buttons are symptoms only.
 */
export default function CycleCard() {
  const { household } = useHousehold()
  const cycle = useCycle(household.id)
  const start = useStartPeriod(household.id)
  const undoStart = useDeletePeriod(household.id)
  const toggle = useToggleDay(household.id)
  const [symptomDay, setSymptomDay] = useState<string | null>(null)
  const [holding, setHolding] = useState<Action | null>(null)
  const [toast, setToast] = useState<{ message: string; periodId?: string } | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  if (!cycle.isSuccess) return <ErrorText error={cycle.error} />

  const today = ymd(new Date())
  const periods = cycle.data.periods
  const ovulations = cycle.data.days.filter((d) => d.kind === 'ovulation').map((d) => d.day)
  const stats = cycleStats(periods, ovulations)
  const now = cycleToday(periods, ovulations, today, stats)

  function act(action: Action, day: string) {
    if (action.kind === 'period') {
      start.mutate(day, { onSuccess: (id) => setToast({ message: `🩸 Period logged for ${day === today ? 'today' : nice(day)}`, periodId: id }) })
    } else if (action.kind === 'symptoms') {
      setSymptomDay(day)
    } else {
      const kind = action.kind === 'symptom' ? 'symptom' : action.kind
      const symptom = action.kind === 'symptom' ? action.key : ''
      toggle.mutate({ day, kind, symptom, wasOn: isLogged(cycle.data, day, kind, symptom) })
    }
  }

  if (!now) {
    return (
      <section aria-label="Cycle" className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5">
        <h2 className="font-bold">Cycle 🌙</h2>
        <p className="mt-1 text-sm text-stone-600">Log when your last period started, and this card will show where you are in your cycle.</p>
        <div className="mt-3 flex justify-center">
          <IconButton label="Period started today" icon="🩸" className="bg-stone-100" onTap={() => act({ kind: 'period' }, today)} onHold={() => setHolding({ kind: 'period' })} />
        </div>
        <Link to="/cycle" className="mt-2 block text-center text-sm font-semibold text-brand-700 underline">
          Open Cycle
        </Link>
        {holding && <PickDay action={holding} onClose={() => setHolding(null)} onPick={(d) => (setHolding(null), act(holding, d))} />}
        <ErrorText error={start.error} />
      </section>
    )
  }

  const late = now.lateBy > 0
  const phase = PHASES[late ? 'luteal' : now.phase]
  const onPeriod = now.periodDay !== null
  const tip = late ? LATE_TIP : now.periodDay === 1 ? PERIOD_STARTED_TIP : tipFor(phase.key, today)
  const on = (kind: 'ovulation' | 'sex') => isLogged(cycle.data, today, kind)

  return (
    <section
      aria-label="Cycle"
      className={`relative overflow-hidden rounded-3xl p-4 pb-5 shadow-soft select-none [-webkit-touch-callout:none] ${phase.card}`}
      style={late ? { boxShadow: 'inset 0 0 0 999px rgb(244 63 94 / 0.16)' } : undefined}
      data-phase={late ? 'late' : phase.key}
    >
      {/* The phase's picture and a few sparkles. */}
      <span aria-hidden className="pointer-events-none absolute top-12 right-4 text-4xl leading-none">
        {phase.emoji}
      </span>
      {phase.sparkles.map((s, i) => (
        <span key={i} aria-hidden className="pointer-events-none absolute text-xs leading-none opacity-60" style={SPARKLE_SPOTS[i]}>
          {s}
        </span>
      ))}

      <div className="relative flex items-center justify-between text-sm font-bold">
        <span>Cycle · {phase.label}</span>
        <Link to="/cycle" className="opacity-75">
          Details ›
        </Link>
      </div>
      <h2 className={`relative mt-1 text-[22px] leading-tight font-extrabold ${late ? 'text-rose-800' : ''}`}>{heading(now)}</h2>
      <p className="relative text-sm opacity-80">{subline(now, stats.cycle, stats.period)}</p>
      <p className={`relative mt-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${phase.inner}`}>
        <span aria-hidden>🥚</span> {chanceText(now, today)}
      </p>
      <div className={`relative mt-3 rounded-2xl px-3 py-2.5 text-sm leading-snug ${phase.inner}`}>
        <span className="block text-[11px] font-bold tracking-wide uppercase opacity-70">Today</span>
        {tip}
      </div>

      <div className={`relative mt-4 flex flex-wrap justify-center gap-y-3 ${onPeriod ? 'gap-x-2.5' : 'gap-x-5'}`}>
        {onPeriod ? (
          <>
            {PERIOD_QUICK.map((key) => {
              const s = symptomInfo(key)
              return (
                <IconButton
                  key={key}
                  label={s.label}
                  icon={s.icon}
                  on={isLogged(cycle.data, today, 'symptom', key)}
                  className={`size-10! ${phase.button}`}
                  onTap={() => act({ kind: 'symptom', key }, today)}
                  onHold={() => setHolding({ kind: 'symptom', key })}
                />
              )
            })}
            <IconButton label="More symptoms" icon="＋" className={`size-10! ${phase.button}`} onTap={() => setSymptomDay(today)} onHold={() => setHolding({ kind: 'symptoms' })} />
          </>
        ) : (
          <>
            <IconButton label="Period started today" icon="🩸" className={phase.button} onTap={() => act({ kind: 'period' }, today)} onHold={() => setHolding({ kind: 'period' })} />
            <IconButton label="Ovulation today" icon="🥚" on={on('ovulation')} className={phase.button} onTap={() => act({ kind: 'ovulation' }, today)} onHold={() => setHolding({ kind: 'ovulation' })} />
            <IconButton label="Had sex today" icon="❤️" on={on('sex')} className={phase.button} onTap={() => act({ kind: 'sex' }, today)} onHold={() => setHolding({ kind: 'sex' })} />
            <IconButton label="Symptoms today" icon="🤕" className={phase.button} onTap={() => setSymptomDay(today)} onHold={() => setHolding({ kind: 'symptoms' })} />
          </>
        )}
      </div>
      <ErrorText error={start.error ?? toggle.error ?? undoStart.error} />

      {symptomDay && (
        <Sheet title={`Symptoms & mood · ${symptomDay === today ? 'today' : nice(symptomDay)}`} onClose={() => setSymptomDay(null)}>
          <SymptomChips day={symptomDay} />
        </Sheet>
      )}
      {holding && <PickDay action={holding} onClose={() => setHolding(null)} onPick={(d) => (setHolding(null), act(holding, d))} />}
      {toast && (
        <Toast
          message={toast.message}
          actionLabel={toast.periodId ? 'Undo' : undefined}
          onAction={() => {
            if (toast.periodId) undoStart.mutate(toast.periodId)
            setToast(null)
          }}
          onClose={closeToast}
        />
      )}
    </section>
  )
}

/** Sparkle spots around the picture, clear of the text. */
const SPARKLE_SPOTS = [
  { top: 36, right: 64 },
  { top: 100, right: 20 },
  { top: 92, right: 6 },
]

function heading(t: CycleToday): string {
  if (t.periodDay !== null) return `Period · day ${t.periodDay}`
  if (t.lateBy > 0) return `Period is ${plural(t.lateBy, 'day')} late`
  if (t.daysUntil === 0) return 'Period due today'
  if (t.daysUntil === 1) return 'Period due tomorrow'
  return `Next period in ~${t.daysUntil} days`
}

function subline(t: CycleToday, cycle: number, period: number): string {
  if (t.periodDay !== null) return `Usually ~${period} days · next one around ${format(parseISO(t.next), 'MMM d')}`
  if (t.lateBy > 0) return `Expected ${nice(t.next)} · day ${t.dayOf} of ~${cycle}`
  return `Around ${nice(t.next)} · day ${t.dayOf} of ~${cycle}`
}

function chanceText(t: CycleToday, today: string): string {
  if (t.chance === 'low') return 'Low chance of ovulation'
  if (t.chance === 'medium') return 'Medium chance of ovulation'
  if (t.ovulationLogged) return 'High chance of ovulation · logged'
  const when = t.ovulation === today ? 'today' : t.ovulation < today ? 'just passed' : format(parseISO(t.ovulation), 'EEEE')
  return `High chance of ovulation · likely ${when}`
}

/** A round icon button. Tap = today; hold (half a second) = pick another day. */
function IconButton({ label, icon, on = false, className, onTap, onHold }: { label: string; icon: ReactNode; on?: boolean; className: string; onTap: () => void; onHold: () => void }) {
  const timer = useRef<number | null>(null)
  const held = useRef(false)
  const cancel = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      title={label}
      onPointerDown={() => {
        held.current = false
        cancel()
        timer.current = window.setTimeout(() => {
          held.current = true
          onHold()
        }, 500)
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        cancel()
        if (!held.current) onTap()
        held.current = false
      }}
      className={`flex size-11 items-center justify-center rounded-full text-xl transition-transform active:scale-90 ${className} ${on ? 'ring-2 ring-rose-400' : ''}`}
    >
      <span aria-hidden>{icon}</span>
    </button>
  )
}

const ACTION_LABEL: Record<Action['kind'], string> = {
  period: 'Period started on…',
  ovulation: 'Ovulation on…',
  sex: 'Had sex on…',
  symptoms: 'Symptoms on…',
  symptom: 'Symptom on…',
}

/** Pick a day (today or earlier) for a held button. */
function PickDay({ action, onClose, onPick }: { action: Action; onClose: () => void; onPick: (day: string) => void }) {
  const today = ymd(new Date())
  const [day, setDay] = useState(today)
  const title = action.kind === 'symptom' ? `${symptomInfo(action.key).label} on…` : ACTION_LABEL[action.kind]
  return (
    <Sheet title={title} onClose={onClose}>
      <label htmlFor="cycle-day" className="mb-1 block text-sm font-medium text-stone-700">
        Day
      </label>
      <input
        id="cycle-day"
        type="date"
        max={today}
        value={day}
        onChange={(e) => setDay(e.target.value)}
        className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base"
      />
      <button
        type="button"
        disabled={!day || day > today}
        onClick={() => onPick(day)}
        className="min-h-11 w-full rounded-xl bg-brand-700 font-semibold text-white disabled:bg-stone-300"
      >
        Save
      </button>
    </Sheet>
  )
}
