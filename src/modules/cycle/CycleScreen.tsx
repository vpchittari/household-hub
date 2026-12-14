import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, differenceInCalendarDays, eachDayOfInterval, format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { isLogged, useCycle, useDeletePeriod, useStartPeriod, useToggleDay, useUpdatePeriod } from '../../core/cycle/hooks'
import { cycleGaps, cycleStats, cycleToday, iso } from '../../core/cycle/predict'
import { ymd } from '../../core/notes/dates'
import type { CyclePeriod } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { chipClass, SymptomChips } from './DayLog'
import { Sheet } from '../../ui/Sheet'

const short = (d: string) => format(parseISO(d), 'MMM d')

/**
 * /cycle: this cycle as a strip of days, the averages, a log for any day
 * (period, ovulation, sex, symptoms and mood), and every past cycle. Tap a
 * past cycle to fix its dates.
 */
export function CycleScreen() {
  const { household } = useHousehold()
  const cycle = useCycle(household.id)
  const today = ymd(new Date())
  const [day, setDay] = useState(today)
  const [editing, setEditing] = useState<CyclePeriod | 'new' | null>(null)

  const periods = cycle.data?.periods ?? []
  const ovulations = (cycle.data?.days ?? []).filter((d) => d.kind === 'ovulation').map((d) => d.day)
  const stats = cycleStats(periods, ovulations)
  const now = cycleToday(periods, ovulations, today, stats)
  const gaps = cycleGaps(periods)
  const longest = Math.max(32, ...gaps.map((g) => g.days).filter((d) => d <= 60))

  return (
    <>
      <Link to="/" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Home
      </Link>
      <h1 className="text-2xl font-bold">Cycle 🌙</h1>
      <ErrorText error={cycle.error} />

      {cycle.isSuccess && (
        <>
          {now && (
            <Card>
              <div className="flex items-baseline justify-between">
                <h2 className="font-bold">This cycle · day {now.dayOf}</h2>
                <span className="text-xs text-stone-500">started {short(now.start)}</span>
              </div>
              <Strip start={now.start} end={iso(addDays(parseISO(now.start), Math.max(stats.cycle, now.dayOf) - 1))} today={today} periodEnd={now.periodEnd} fertile={now.fertile} ovulation={now.ovulation} sexDays={new Set((cycle.data.days ?? []).filter((d) => d.kind === 'sex').map((d) => d.day))} />
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-stone-600">
                <Key className="bg-rose-400" label="Period" />
                <Key className="bg-amber-200" label="Higher risk" />
                <Key className="bg-amber-500" label="Likely ovulation" />
                <Key className="bg-white ring-2 ring-stone-900" label="Today" />
                <span>❤️ dot = sex</span>
              </p>
            </Card>
          )}

          <div className="grid grid-cols-3 gap-2">
            <Stat value={`${stats.cycle} days`} label={stats.basedOn ? `average cycle (${stats.range[0]}–${stats.range[1]})` : 'typical cycle (no history yet)'} />
            <Stat value={`${stats.period} days`} label="average period" />
            <Stat value={now ? short(now.next) : '–'} label={now ? `next period (${short(now.nextWindow[0])}–${short(now.nextWindow[1])})` : 'next period'} />
          </div>

          <DayCard day={day} today={today} periods={periods} onDay={setDay} />

          <section aria-labelledby="past-heading" className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 id="past-heading" className="text-sm font-bold tracking-wide text-stone-500 uppercase">
                Past cycles
              </h2>
              <button type="button" onClick={() => setEditing('new')} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                <Plus aria-hidden className="size-4" /> Add a period
              </button>
            </div>
            {periods.length === 0 ? (
              <Card>
                <p className="text-sm text-stone-600">No periods yet. Tap 🩸 on Home when one starts, or add past ones here.</p>
              </Card>
            ) : (
              <Card className="px-3 py-1">
                <ul className="divide-y divide-stone-100">
                  {periods.map((p) => {
                    const gap = gaps.find((g) => g.start_on === p.start_on)
                    const days = gap ? gap.days : differenceInCalendarDays(parseISO(today), parseISO(p.start_on)) + 1
                    const counted = gap?.counted ?? true
                    return (
                      <li key={p.id}>
                        <button type="button" onClick={() => setEditing(p)} className="grid w-full grid-cols-[7.5rem_1fr_3.5rem] items-center gap-2 py-2 text-left text-sm">
                          <span className="font-semibold">
                            {short(p.start_on)}
                            {p.estimated && <span className="ml-1 text-[11px] font-bold text-stone-400">≈ estimated</span>}
                            {!p.estimated && gap && !counted && <span className="ml-1 text-[11px] font-bold text-stone-400">not counted</span>}
                          </span>
                          <span className="h-2.5 overflow-hidden rounded-full bg-stone-100" aria-hidden>
                            <span className={`block h-full rounded-full ${!gap ? 'bg-rose-200' : counted ? 'bg-rose-400' : 'bg-stone-300'}`} style={{ width: `${Math.min(100, (days / longest) * 100)}%` }} />
                          </span>
                          <span className="text-right text-xs text-stone-600">{gap ? `${days} days` : 'now'}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </Card>
            )}
          </section>
          <p className="px-2 text-center text-xs text-stone-500">
            ≈ estimated starts are shown, but cycles touching one aren't counted in the average (gray). Tap a cycle to fix its dates.
            <br />
            Predictions are estimates from past cycles, not birth control.
          </p>
        </>
      )}

      {editing && <EditPeriod period={editing === 'new' ? null : editing} usual={stats.period} onClose={() => setEditing(null)} />}
    </>
  )
}

function Key({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden className={`inline-block size-2.5 rounded-sm ${className}`} />
      {label}
    </span>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-white p-2.5 text-center shadow-soft ring-1 ring-stone-900/5">
      <p className="text-lg font-extrabold">{value}</p>
      <p className="text-[11px] leading-tight text-stone-500">{label}</p>
    </div>
  )
}

/** The days of this cycle, coloured: period, higher risk, likely ovulation; today outlined. */
function Strip({ start, end, today, periodEnd, fertile, ovulation, sexDays }: { start: string; end: string; today: string; periodEnd: string; fertile: [string, string]; ovulation: string; sexDays: Set<string> }) {
  const days = eachDayOfInterval({ start: parseISO(start), end: parseISO(end) }).map(iso)
  return (
    <ol className="mt-2.5 grid grid-cols-[repeat(13,minmax(0,1fr))] gap-[3px]" aria-label="Days of this cycle">
      {days.map((d) => {
        const kind = d <= periodEnd ? 'period' : d === ovulation ? 'ovulation' : d >= fertile[0] && d <= fertile[1] ? 'fertile' : 'plain'
        const colour = { period: 'bg-rose-400 text-white', ovulation: 'bg-amber-500 text-white', fertile: 'bg-amber-200 text-amber-900', plain: 'bg-stone-100 text-stone-500' }[kind]
        const label = `${format(parseISO(d), 'EEE MMM d')}${kind === 'period' ? ', period' : kind === 'ovulation' ? ', likely ovulation' : kind === 'fertile' ? ', higher risk' : ''}${d === today ? ', today' : ''}`
        return (
          <li key={d} aria-label={label} className={`relative flex h-7 items-center justify-center rounded-md text-[10.5px] font-bold ${colour} ${d === today ? 'ring-2 ring-stone-900 ring-offset-1' : ''}`}>
            {parseISO(d).getDate()}
            {sexDays.has(d) && <span aria-hidden className="absolute -bottom-0.5 size-1.5 rounded-full bg-rose-600 ring-1 ring-white" />}
          </li>
        )
      })}
    </ol>
  )
}

/** Log one day: period started, ovulation, sex, symptoms and mood. Arrows move between days. */
function DayCard({ day, today, periods, onDay }: { day: string; today: string; periods: CyclePeriod[]; onDay: (d: string) => void }) {
  const { household } = useHousehold()
  const cycle = useCycle(household.id)
  const toggle = useToggleDay(household.id)
  const start = useStartPeriod(household.id)
  const remove = useDeletePeriod(household.id)
  const startedHere = periods.find((p) => p.start_on === day)
  const label = day === today ? `Today · ${format(parseISO(day), 'EEE MMM d')}` : format(parseISO(day), 'EEEE MMM d')
  const move = (n: number) => onDay(iso(addDays(parseISO(day), n)))

  return (
    <section aria-label="Log a day" className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <button type="button" onClick={() => move(-1)} aria-label="Day before" className="flex size-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100">
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <h2 className="text-sm font-bold tracking-wide text-stone-500 uppercase">{label}</h2>
        <button type="button" onClick={() => move(1)} disabled={day >= today} aria-label="Day after" className="flex size-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 disabled:opacity-30">
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>
      <Card>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!!startedHere}
            onClick={() => {
              if (!startedHere) start.mutate(day)
              else if (window.confirm(`Remove the period that started ${format(parseISO(day), 'MMM d')}?`)) remove.mutate(startedHere.id)
            }}
            className={chipClass(!!startedHere)}
          >
            🩸 Period started
          </button>
          {(['ovulation', 'sex'] as const).map((kind) => {
            const on = isLogged(cycle.data, day, kind)
            return (
              <button key={kind} type="button" aria-pressed={on} onClick={() => toggle.mutate({ day, kind, wasOn: on })} className={chipClass(on)}>
                {kind === 'ovulation' ? '🥚 Ovulation' : '❤️ Sex'}
              </button>
            )
          })}
        </div>
        <p className="mt-4 mb-2 text-sm font-bold">Symptoms & mood</p>
        <SymptomChips day={day} />
        <ErrorText error={toggle.error ?? start.error ?? remove.error} />
      </Card>
    </section>
  )
}

/** Add a past period, or fix one: start, end, and whether the start is a guess. */
function EditPeriod({ period, usual, onClose }: { period: CyclePeriod | null; usual: number; onClose: () => void }) {
  const { household } = useHousehold()
  const update = useUpdatePeriod(household.id)
  const add = useStartPeriod(household.id)
  const remove = useDeletePeriod(household.id)
  const today = ymd(new Date())
  const [startOn, setStartOn] = useState(period?.start_on ?? today)
  const [endOn, setEndOn] = useState(period?.end_on ?? '')
  const [estimated, setEstimated] = useState(period?.estimated ?? false)
  const [problem, setProblem] = useState<string | null>(null)
  const assumed = startOn ? short(iso(addDays(parseISO(startOn), usual - 1))) : ''

  async function save() {
    if (!startOn || startOn > today) return setProblem('Pick a start day that has already come.')
    if (endOn && (endOn < startOn || differenceInCalendarDays(parseISO(endOn), parseISO(startOn)) > 14)) return setProblem('The end should be on or after the start, within 2 weeks.')
    setProblem(null)
    const patch = { start_on: startOn, end_on: endOn || null, estimated }
    try {
      if (period) await update.mutateAsync({ id: period.id, patch })
      else {
        const id = await add.mutateAsync(startOn)
        if (endOn || estimated) await update.mutateAsync({ id, patch })
      }
      onClose()
    } catch {
      // Shown below by ErrorText.
    }
  }

  const input = 'block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base'
  return (
    <Sheet title={period ? `Period from ${short(period.start_on)}` : 'Add a period'} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium text-stone-700">
          Started
          <input type="date" max={today} value={startOn} onChange={(e) => setStartOn(e.target.value)} className={`mt-1 ${input}`} />
        </label>
        <label className="text-sm font-medium text-stone-700">
          Ended
          <input type="date" max={today} value={endOn} onChange={(e) => setEndOn(e.target.value)} className={`mt-1 ${input}`} />
        </label>
      </div>
      {!endOn && <p className="-mt-2 text-xs text-stone-500">No end date: assumed to end around {assumed} (your usual {usual} days).</p>}
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={estimated} onChange={(e) => setEstimated(e.target.checked)} className="mt-0.5 size-5 accent-brand-700" />
        <span>
          The start date is an estimate
          <span className="block text-xs text-stone-500">Shown, but not used for the average.</span>
        </span>
      </label>
      {problem && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{problem}</p>}
      <ErrorText error={update.error ?? add.error ?? remove.error} />
      <Button className="w-full" onClick={save} busy={update.isPending || add.isPending}>
        Save
      </Button>
      {period && (
        <button
          type="button"
          onClick={() => window.confirm(`Delete the period from ${short(period.start_on)}?`) && remove.mutate(period.id, { onSuccess: onClose })}
          className="block w-full text-center text-sm font-semibold text-rose-700 underline"
        >
          Delete this period
        </button>
      )}
    </Sheet>
  )
}
