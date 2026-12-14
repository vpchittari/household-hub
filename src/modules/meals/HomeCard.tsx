import { useState } from 'react'
import { Link } from 'react-router-dom'
import { endOfMonth, format } from 'date-fns'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useGroceryTrips } from '../../core/meals/hooks'
import { dollars, isEmpty, hasPersonal, money, monthStart, nextSlot, SLOTS, slotSummary, ymd } from '../../core/meals/plan'
import type { MealSlotKey } from '../../lib/database.types'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { SlotSheet } from './SlotSheet'
import { Faces, useMembers, useRecentSlots, WhoEatsWhat } from './shared'
import { SpendingBar } from './SpendingBar'

/** On Home: today's meals, then this month's food spending. */
export default function MealsHomeCards() {
  return (
    <>
      <TodaysMeals />
      <FoodSpending />
    </>
  )
}

function TodaysMeals() {
  const slots = useRecentSlots()
  const { byId } = useMembers()
  const [open, setOpen] = useState<MealSlotKey | null>(null)
  const now = new Date()
  const today = ymd(now)
  const next = nextSlot(now)
  const nextIdx = SLOTS.findIndex((s) => s.key === next)
  const todays = (slots.data ?? []).filter((s) => s.day === today)
  const find = (key: MealSlotKey) => todays.find((s) => s.slot === key)

  return (
    <section aria-label="Today's meals" className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-base font-bold">Today's meals 🍽️</h2>
        <Link to="/kitchen/meals" className="text-sm font-semibold text-brand-700">
          Week ›
        </Link>
      </div>
      <ul className="divide-y divide-stone-100">
        {SLOTS.map(({ key, label }, i) => {
          const s = find(key)
          const isNext = key === next
          const past = i < nextIdx && key !== 'snacks'
          return (
            <li key={key}>
              <button
                type="button"
                onClick={() => setOpen(key)}
                aria-label={`${label}: ${isEmpty(s) ? 'nothing planned' : slotSummary(s)}`}
                className={`flex w-full items-center gap-3 py-2.5 text-left ${isNext ? '-mx-2 w-[calc(100%+1rem)] rounded-2xl bg-brand-50 px-2' : ''} ${past ? 'opacity-55' : ''}`}
              >
                <span className={`w-[4.5rem] shrink-0 text-[11px] font-extrabold tracking-wide uppercase ${isNext ? 'text-brand-700' : 'text-stone-400'}`}>
                  {label}
                  {isNext && <span className="block text-[10px]">next</span>}
                </span>
                <span className="min-w-0 flex-1">
                  {isEmpty(s) ? (
                    <span className="text-sm text-stone-400">＋ Plan {label.toLowerCase()}</span>
                  ) : (
                    <>
                      <span className="block truncate font-semibold">{slotSummary(s, true)}</span>
                      {hasPersonal(s!) && <WhoEatsWhat items={s!.items} byId={byId} />}
                      {s!.items.some((x) => x.prep) && <span className="block text-xs text-stone-500">♻️ meal-prep leftovers</span>}
                    </>
                  )}
                </span>
                {s && (s.kind === 'delivery' || s.kind === 'out') ? (
                  money(s.cost) != null && <span className="text-sm font-bold">{dollars(money(s.cost)!)}</span>
                ) : (
                  s && (s.kind === 'meal' || s.kind === 'own') && !isEmpty(s) && <Faces ids={s.cooked_by} byId={byId} ask={s.kind === 'meal' && !s.items.every((x) => x.prep)} />
                )}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-1 text-xs text-stone-500">Tap a meal to change it or say who cooked.</p>
      <ErrorText error={slots.error} />
      {open && <SlotSheet day={today} slot={open} current={find(open)} onClose={() => setOpen(null)} />}
    </section>
  )
}

function FoodSpending() {
  const { household } = useHousehold()
  const now = new Date()
  const from = monthStart(now)
  const trips = useGroceryTrips(household.id, from)
  const slots = useRecentSlots()
  if (!trips.isSuccess || !slots.isSuccess) return null
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold">Food spending 💸</h2>
        <Link to="/kitchen/meals/spending" className="text-sm font-semibold text-brand-700">
          {format(now, 'MMMM')} ›
        </Link>
      </div>
      <SpendingBar slots={slots.data} trips={trips.data} from={from} to={ymd(endOfMonth(now))} />
    </Card>
  )
}
