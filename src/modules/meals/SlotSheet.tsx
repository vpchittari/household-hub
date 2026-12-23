import { useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Camera, X } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useMeals, usePlanMany, useSaveMeal, useSaveSlot } from '../../core/meals/hooks'
import { guessMealIcon } from '../../core/meals/icons'
import { KINDS, mealCounts, money, parseMoney, prepTargets, slotLabel } from '../../core/meals/plan'
import { aiSortingOn } from '../../core/notes/hooks'
import { readReceipt, type Receipt } from '../../core/receipts/read'
import { shrinkReceipt } from '../../lib/photos'
import type { MealItem, MealSlot, MealSlotKey, MealSlotKind } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'
import { Button } from '../../ui/Button'
import { ErrorText } from '../../ui/ErrorText'
import { MoneyField } from '../../ui/MoneyField'
import { Sheet } from '../../ui/Sheet'
import { dayName, useMembers, useRecentSlots } from './shared'

const QUICK: Exclude<MealSlotKind, 'meal' | 'skipped'>[] = ['delivery', 'out', 'leftovers', 'own']

export const chip = (on: boolean) =>
  `inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-bold ring-1 ${on ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-600 ring-stone-200'}`

/**
 * Plan or change one meal (e.g. Monday's breakfast): what's on and who it's
 * for, or delivery / eating out (with the cost), leftovers, own meals; and
 * who cooked. A meal-prep recipe offers to put its leftovers in the next
 * free lunches and dinners.
 */
export function SlotSheet({ day, slot, current, onClose }: { day: string; slot: MealSlotKey; current?: MealSlot; onClose: () => void }) {
  const { household } = useHousehold()
  const { people, byId } = useMembers()
  const library = useMeals(household.id)
  const recent = useRecentSlots()
  const save = useSaveSlot(household.id)
  const planMany = usePlanMany(household.id)
  const addMeal = useSaveMeal(household.id)

  const [kind, setKind] = useState<MealSlotKind>(current?.kind ?? 'meal')
  const [items, setItems] = useState<MealItem[]>(current?.items ?? [])
  const [cooked, setCooked] = useState<string[]>(current?.cooked_by ?? [])
  const [place, setPlace] = useState(current?.place ?? '')
  const [costText, setCostText] = useState(current?.cost != null ? String(money(current.cost)) : '')
  const [paidBy, setPaidBy] = useState<string | null>(current?.paid_by ?? null)
  const [split, setSplit] = useState(current?.split ?? false)
  const [search, setSearch] = useState('')
  const [added, setAdded] = useState<string[]>([])
  const [fillPrep, setFillPrep] = useState(true)

  const ordering = kind === 'delivery' || kind === 'out'
  const cost = parseMoney(costText)
  const costInvalid = ordering && Number.isNaN(cost)
  const showItems = kind === 'meal' || kind === 'own' || kind === 'leftovers'
  const showCooked = kind === 'meal' || kind === 'own' || kind === 'skipped'

  // Meal prep: a recipe that makes several meals, added just now.
  const prepItem = items.find((i) => !i.prep && i.meal_id && added.includes(i.meal_id) && (library.data?.find((m) => m.id === i.meal_id)?.makes ?? 1) > 1)
  const prepMakes = prepItem ? library.data!.find((m) => m.id === prepItem.meal_id)!.makes : 1
  const targets = prepItem && kind === 'meal' ? prepTargets(recent.data ?? [], day, slot, prepMakes) : []

  // The picker: your meals, most eaten first, matching what's typed.
  const counts = mealCounts(recent.data ?? [])
  const q = search.trim().toLowerCase()
  const choices = (library.data ?? [])
    .filter((m) => !items.some((i) => i.meal_id === m.id) && (!q || m.name.toLowerCase().includes(q)))
    .sort((a, b) => (counts.get(b.name.toLowerCase()) ?? 0) - (counts.get(a.name.toLowerCase()) ?? 0) || a.name.localeCompare(b.name))
    .slice(0, q ? 6 : 8)
  const exact = (library.data ?? []).some((m) => m.name.toLowerCase() === q)

  const addItem = (item: MealItem) => {
    setItems((list) => [...list, item])
    if (item.meal_id) setAdded((a) => [...a, item.meal_id!])
    setSearch('')
  }
  const addNew = async () => {
    const name = search.trim()
    if (!name) return
    const meal = await addMeal.mutateAsync({ draft: { name, icon: guessMealIcon(name) } })
    addItem({ meal_id: meal.id, name: meal.name, icon: meal.icon, for: null })
  }

  const submit = async () => {
    if (costInvalid) return
    await save.mutateAsync({
      day,
      slot,
      kind,
      items: showItems ? items : [],
      cooked_by: showCooked && kind !== 'skipped' ? cooked : [],
      place: ordering ? place.trim() || null : null,
      cost: ordering ? cost : null,
      paid_by: ordering && !split ? paidBy : null,
      split: ordering && split,
    })
    if (prepItem && fillPrep && targets.length) {
      await planMany.mutateAsync(targets.map((t) => ({ day: t.day, slot: t.slot, kind: 'meal' as const, items: [{ ...prepItem, for: null, prep: true }], place: null })))
    }
    onClose()
  }
  const clear = async () => {
    await save.mutateAsync({ day, slot })
    onClose()
  }

  return (
    <Sheet title={`${slotLabel(slot)} · ${dayName(day) === 'Today' ? 'today' : format(parseISO(day), 'EEE MMM d')}`} onClose={onClose}>
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Instead of cooking">
        {QUICK.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(kind === k ? 'meal' : k)}
            className={`flex flex-col items-center rounded-2xl px-1 py-2 text-xs font-bold ring-1 ${kind === k ? 'bg-orange-50 text-orange-800 ring-orange-400' : 'bg-white text-stone-600 ring-stone-200'}`}
          >
            <span aria-hidden className="text-xl">
              {KINDS[k].icon}
            </span>
            {KINDS[k].label}
          </button>
        ))}
      </div>

      {showItems && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-stone-700">{kind === 'leftovers' ? 'Leftovers of… (optional)' : kind === 'own' ? 'Who eats what (optional)' : "What's on"}</p>
          {items.length > 0 && (
            <ul className="space-y-1.5">
              {items.map((item, idx) => (
                <li key={idx} className="flex items-center gap-2 rounded-2xl bg-stone-50 py-1.5 pr-1 pl-3 ring-1 ring-stone-100">
                  <span aria-hidden className="text-lg">
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-semibold">
                    {item.name}
                    {item.prep && <span className="ml-1 text-xs font-medium text-stone-500">♻️ meal prep</span>}
                  </span>
                  {people.length > 1 && (
                    <span className="flex gap-1" role="group" aria-label={`Who has ${item.name}`}>
                      {[null, ...people.map((m) => m.id)].map((id) => {
                        const m = id ? byId.get(id) : null
                        const on = item.for === id
                        return (
                          <button
                            key={id ?? 'both'}
                            type="button"
                            aria-pressed={on}
                            aria-label={m ? `Just ${m.display_name}` : 'Both'}
                            onClick={() => setItems((list) => list.map((x, i) => (i === idx ? { ...x, for: id } : x)))}
                            className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-xs font-bold ring-1 ${on ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-500 ring-stone-200'}`}
                          >
                            {m ? m.avatar || m.display_name.slice(0, 1) : 'Both'}
                          </button>
                        )
                      })}
                    </span>
                  )}
                  <button type="button" aria-label={`Remove ${item.name}`} onClick={() => setItems((list) => list.filter((_, i) => i !== idx))} className="flex size-8 items-center justify-center rounded-full text-stone-400">
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input
            type="search"
            aria-label="Add a meal"
            placeholder="🔍 Add a meal… e.g. oatmeal"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              const hit = choices.find((m) => m.name.toLowerCase() === q) ?? (q && choices.length === 1 ? choices[0] : undefined)
              if (hit) addItem({ meal_id: hit.id, name: hit.name, icon: hit.icon, for: null })
              else void addNew()
            }}
            className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base placeholder:text-stone-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {choices.map((m) => (
              <button key={m.id} type="button" onClick={() => addItem({ meal_id: m.id, name: m.name, icon: m.icon, for: null })} className={chip(false)}>
                <span aria-hidden>{m.icon}</span> {m.name}
              </button>
            ))}
            {q && !exact && (
              <button type="button" onClick={() => void addNew()} className="inline-flex min-h-9 items-center rounded-full bg-emerald-50 px-3 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200">
                ＋ Add “{search.trim()}”
              </button>
            )}
          </div>
          {!q && choices.length > 0 && <p className="text-xs text-stone-500">Your meals, most eaten first. Anything new is saved to Recipes.</p>}
          {targets.length > 0 && prepItem && (
            <label className="flex items-start gap-2 rounded-2xl bg-emerald-50 p-3 text-sm ring-1 ring-emerald-200">
              <input type="checkbox" checked={fillPrep} onChange={(e) => setFillPrep(e.target.checked)} className="mt-0.5 size-5 accent-emerald-700" />
              <span>
                ♻️ <b>{prepItem.name}</b> makes {prepMakes}. Put the leftovers in{' '}
                {targets.map((t) => `${dayName(t.day) === 'Today' ? 'today' : format(parseISO(t.day), 'EEE')} ${t.slot}`).join(', ')}?
              </span>
            </label>
          )}
        </div>
      )}

      {ordering && (
        <div className="space-y-3">
          {aiSortingOn() && (
            <ScanOrder
              onRead={(r) => {
                if (r.store) setPlace(r.store)
                if (r.total != null) setCostText(r.total.toFixed(2))
              }}
            />
          )}
          <div>
            <label htmlFor="meal-place" className="mb-1 block text-sm font-medium text-stone-700">
              From <span className="text-xs text-stone-400">optional</span>
            </label>
            <input
              id="meal-place"
              value={place}
              maxLength={80}
              onChange={(e) => setPlace(e.target.value)}
              placeholder={kind === 'delivery' ? 'e.g. Thai Basil · DoorDash' : 'e.g. Osteria'}
              className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base placeholder:text-stone-400 focus:border-brand-600 focus:outline-none"
            />
          </div>
          <MoneyField label="Cost (with tip)" value={costText} onChange={setCostText} invalid={costInvalid} hint="Plan it now and add the cost later." />
          <div>
            <p className="mb-1 text-sm font-medium text-stone-700">
              Who paid? <span className="text-xs text-stone-400">optional</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {people.map((m) => (
                <button key={m.id} type="button" aria-pressed={!split && paidBy === m.id} onClick={() => (setSplit(false), setPaidBy(paidBy === m.id ? null : m.id))} className={chip(!split && paidBy === m.id)}>
                  <MemberAvatar member={m} size="sm" /> {m.display_name}
                </button>
              ))}
              {people.length > 1 && (
                <button type="button" aria-pressed={split} onClick={() => (setSplit(!split), setPaidBy(null))} className={chip(split)}>
                  Split
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showCooked && (
        <div>
          <p className="mb-1 text-sm font-semibold text-stone-700">Who cooked?</p>
          <div className="flex flex-wrap gap-2">
            {people.map((m) => {
              const on = kind !== 'skipped' && cooked.includes(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    if (kind === 'skipped') setKind('meal')
                    setCooked((c) => (c.includes(m.id) && kind !== 'skipped' ? c.filter((x) => x !== m.id) : [...new Set([...c, m.id])]))
                  }}
                  className={chip(on)}
                >
                  <MemberAvatar member={m} size="sm" /> {m.display_name}
                </button>
              )
            })}
            <button type="button" aria-pressed={kind === 'skipped'} onClick={() => setKind(kind === 'skipped' ? 'meal' : 'skipped')} className={chip(kind === 'skipped')}>
              Skipped
            </button>
          </div>
        </div>
      )}

      <ErrorText error={save.error ?? planMany.error ?? addMeal.error} />
      <Button className="w-full" busy={save.isPending || planMany.isPending} disabled={costInvalid} onClick={() => void submit()}>
        Save
      </Button>
      {current && (
        <button type="button" onClick={() => void clear()} className="block w-full text-center text-sm font-semibold text-rose-700 underline">
          Clear this meal
        </button>
      )}
    </Sheet>
  )
}

/** "📷 Scan receipt" for a delivery or restaurant order: Gemini fills in the place and the total (with tip). */
function ScanOrder({ onRead }: { onRead: (r: Receipt) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<'idle' | 'reading' | 'done'>('idle')
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <div>
      <button
        type="button"
        disabled={state === 'reading'}
        onClick={() => input.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-emerald-500 bg-emerald-50 py-2.5 text-sm font-extrabold text-emerald-800"
      >
        <Camera aria-hidden className="size-4" /> {state === 'reading' ? 'Reading the receipt… ✨' : state === 'done' ? 'Read ✓ · scan again' : 'Scan receipt'}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label="Order receipt photo"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          setState('reading')
          setProblem(null)
          try {
            onRead(await readReceipt([await shrinkReceipt(file)], 'order'))
            setState('done')
          } catch (err) {
            setProblem(err instanceof Error ? err.message : String(err))
            setState('idle')
          }
        }}
      />
      {problem && <p className="mt-1 text-sm text-rose-700">{problem}</p>}
    </div>
  )
}
