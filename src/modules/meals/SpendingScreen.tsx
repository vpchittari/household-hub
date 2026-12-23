import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addMonths, endOfMonth, format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useGroceryTrips, useMealSlots } from '../../core/meals/hooks'
import { dollars, KINDS, money, ymd } from '../../core/meals/plan'
import type { GroceryTrip, MealSlot } from '../../lib/database.types'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { SlotSheet } from './SlotSheet'
import { SpendingBar } from './SpendingBar'
import { TripSheet } from './TripSheet'

/**
 * /kitchen/meals/spending: a month of food spending. Grocery trips plus
 * delivery and eating out, newest first. Tap one to fix it.
 */
export function SpendingScreen() {
  const { household } = useHousehold()
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM-01'))
  const from = month
  const to = ymd(endOfMonth(parseISO(month)))
  const trips = useGroceryTrips(household.id, from)
  const slots = useMealSlots(household.id, from, to)
  const [trip, setTrip] = useState<GroceryTrip | 'new' | null>(null)
  const [order, setOrder] = useState<MealSlot | null>(null)
  const thisMonth = month === format(new Date(), 'yyyy-MM-01')

  const monthTrips = (trips.data ?? []).filter((t) => t.shopped_on <= to)
  const orders = (slots.data ?? []).filter((s) => s.kind === 'delivery' || s.kind === 'out')
  const rows = [
    ...monthTrips.map((t) => ({
      day: t.shopped_on,
      key: t.id,
      icon: '🛒',
      text: t.store || 'Groceries',
      extra: [t.items?.length && `${t.items.length} items`, t.receipt_paths?.length && '🧾 receipt'].filter(Boolean).join(' · '),
      amount: money(t.total),
      open: () => setTrip(t),
    })),
    ...orders.map((s) => ({ day: s.day, key: s.id, icon: KINDS[s.kind as 'delivery' | 'out'].icon, text: s.place || KINDS[s.kind as 'delivery' | 'out'].label, extra: '', amount: money(s.cost), open: () => setOrder(s) })),
  ].sort((a, b) => b.day.localeCompare(a.day))

  return (
    <>
      <Link to="/kitchen/meals" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Meals
      </Link>
      <h1 className="text-2xl font-bold">Food spending 💸</h1>
      <Card>
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Month before" onClick={() => setMonth(format(addMonths(parseISO(month), -1), 'yyyy-MM-01'))} className="flex size-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100">
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <h2 className="font-bold">{format(parseISO(month), 'MMMM yyyy')}</h2>
          <button type="button" aria-label="Month after" disabled={thisMonth} onClick={() => setMonth(format(addMonths(parseISO(month), 1), 'yyyy-MM-01'))} className="flex size-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 disabled:opacity-30">
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
        {trips.isSuccess && slots.isSuccess && <SpendingBar slots={slots.data} trips={monthTrips} from={from} to={to} />}
        <ErrorText error={trips.error ?? slots.error} />
      </Card>

      <button type="button" onClick={() => setTrip('new')} className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-white py-3 font-bold text-brand-700 shadow-soft ring-1 ring-stone-900/5">
        <Plus aria-hidden className="size-4" /> Add a grocery trip
      </button>

      {rows.length > 0 && (
        <ul className="divide-y divide-stone-100 rounded-3xl bg-white px-3 shadow-soft ring-1 ring-stone-900/5" aria-label="Trips and orders">
          {rows.map((r) => (
            <li key={r.key}>
              <button type="button" onClick={r.open} className="flex w-full items-center gap-3 py-2.5 text-left">
                <span aria-hidden className="text-xl">
                  {r.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.text}</span>
                  <span className="block text-xs text-stone-500">
                    {format(parseISO(r.day), 'EEE MMM d')}
                    {r.extra && ` · ${r.extra}`}
                  </span>
                </span>
                <span className={`font-bold ${r.amount == null ? 'text-sm font-medium text-stone-400' : ''}`}>{r.amount == null ? 'no cost yet' : dollars(r.amount)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {trips.isSuccess && slots.isSuccess && rows.length === 0 && <p className="px-1 text-sm text-stone-500">Nothing this month yet. Grocery totals are asked when you finish Going shopping; delivery and eating out costs come from the meal plan.</p>}
      <p className="px-1 text-xs text-stone-500">Limits come later.</p>

      {trip && <TripSheet trip={trip === 'new' ? undefined : trip} onClose={() => setTrip(null)} />}
      {order && <SlotSheet day={order.day} slot={order.slot} current={order} onClose={() => setOrder(null)} />}
    </>
  )
}
