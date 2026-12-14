import { useState } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useDeleteTrip, useSaveTrip } from '../../core/meals/hooks'
import { money, parseMoney, ymd } from '../../core/meals/plan'
import type { GroceryTrip } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { ErrorText } from '../../ui/ErrorText'
import { MoneyField } from '../../ui/MoneyField'
import { Sheet } from '../../ui/Sheet'

/**
 * A grocery trip: the receipt total and the store, both optional (an empty
 * trip isn't saved). Used after Going shopping, and to add or fix one from
 * Food spending.
 */
export function TripSheet({ trip, title = 'Grocery trip 🛒', intro, skipLabel, onClose, onDone }: { trip?: GroceryTrip; title?: string; intro?: string; skipLabel?: string; onClose: () => void; onDone?: () => void }) {
  const { household } = useHousehold()
  const save = useSaveTrip(household.id)
  const remove = useDeleteTrip(household.id)
  const [day, setDay] = useState(trip?.shopped_on ?? ymd(new Date()))
  const [totalText, setTotalText] = useState(trip?.total != null ? String(money(trip.total)) : '')
  const [store, setStore] = useState(trip?.store ?? '')
  const total = parseMoney(totalText)
  const invalid = Number.isNaN(total)
  const nothing = total === null && !store.trim()
  const finish = () => (onDone ?? onClose)()

  const submit = async () => {
    if (invalid) return
    if (nothing) {
      if (trip) await remove.mutateAsync(trip.id)
      return finish()
    }
    await save.mutateAsync({ id: trip?.id, draft: { shopped_on: day, total, store } })
    finish()
  }

  return (
    <Sheet title={title} onClose={onClose}>
      {intro && <p className="-mt-2 text-sm text-stone-600">{intro}</p>}
      <div className="grid grid-cols-2 gap-3">
        <MoneyField label="Receipt total" value={totalText} onChange={setTotalText} invalid={invalid} />
        <div>
          <label htmlFor="trip-store" className="mb-1 block text-sm font-medium text-stone-700">
            Store
          </label>
          <input
            id="trip-store"
            value={store}
            maxLength={80}
            onChange={(e) => setStore(e.target.value)}
            placeholder="e.g. Trader Joe's"
            className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base placeholder:text-stone-400 focus:border-brand-600 focus:outline-none"
          />
        </div>
      </div>
      {!skipLabel && (
        <div>
          <label htmlFor="trip-day" className="mb-1 block text-sm font-medium text-stone-700">
            Day
          </label>
          <input id="trip-day" type="date" max={ymd(new Date())} value={day} onChange={(e) => setDay(e.target.value)} className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base" />
        </div>
      )}
      <ErrorText error={save.error ?? remove.error} />
      <Button className="w-full" busy={save.isPending || remove.isPending} disabled={invalid || !day} onClick={() => void submit()}>
        {skipLabel ? 'Done' : 'Save'}
      </Button>
      {skipLabel && (
        <button type="button" onClick={finish} className="block w-full text-center text-sm font-semibold text-stone-500">
          {skipLabel}
        </button>
      )}
      {trip && (
        <button type="button" onClick={() => remove.mutate(trip.id, { onSuccess: onClose })} className="block w-full text-center text-sm font-semibold text-rose-700 underline">
          Delete this trip
        </button>
      )}
    </Sheet>
  )
}
