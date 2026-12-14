import { useState, type FormEvent } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { isLogged, useCycle, useToggleDay } from '../../core/cycle/hooks'
import { SYMPTOMS, symptomInfo } from '../../core/cycle/symptoms'
import { ErrorText } from '../../ui/ErrorText'

export const chipClass = (on: boolean) =>
  `inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 transition-colors ${
    on ? 'bg-rose-50 text-rose-800 ring-rose-300' : 'bg-white text-stone-600 ring-stone-200'
  }`

/** Symptoms and moods for one day: tap to tick or untick. "＋ Add" takes your own words. */
export function SymptomChips({ day }: { day: string }) {
  const { household } = useHousehold()
  const cycle = useCycle(household.id)
  const toggle = useToggleDay(household.id)
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')

  // Your own words logged before show up as chips too.
  const own = [...new Set((cycle.data?.days ?? []).filter((d) => d.kind === 'symptom' && !SYMPTOMS.some((s) => s.key === d.symptom)).map((d) => d.symptom))]
  const all = [...SYMPTOMS, ...own.map(symptomInfo)]

  function add(e: FormEvent) {
    e.preventDefault()
    const words = text.trim().slice(0, 40)
    if (!words) return
    toggle.mutate({ day, kind: 'symptom', symptom: words, wasOn: false })
    setText('')
    setAdding(false)
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {all.map((s) => {
          const on = isLogged(cycle.data, day, 'symptom', s.key)
          return (
            <button key={s.key} type="button" aria-pressed={on} onClick={() => toggle.mutate({ day, kind: 'symptom', symptom: s.key, wasOn: on })} className={chipClass(on)}>
              <span aria-hidden>{s.icon}</span> {s.label}
            </button>
          )
        })}
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className={chipClass(false)}>
            ＋ Add
          </button>
        )}
      </div>
      {adding && (
        <form onSubmit={add} className="mt-2 flex gap-2">
          <label htmlFor="own-symptom" className="sr-only">
            Your own symptom
          </label>
          <input
            id="own-symptom"
            autoFocus
            value={text}
            maxLength={40}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. dizzy"
            className="block min-h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-base focus:border-brand-600 focus:outline-none"
          />
          <button type="submit" className="shrink-0 rounded-xl bg-brand-700 px-3 text-sm font-semibold text-white">
            Add
          </button>
        </form>
      )}
      <ErrorText error={toggle.error ?? cycle.error} />
    </div>
  )
}
