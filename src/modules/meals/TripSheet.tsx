import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useDeleteTrip, useSaveTrip } from '../../core/meals/hooks'
import { dollars, money, parseMoney, ymd } from '../../core/meals/plan'
import { aiSortingOn } from '../../core/notes/hooks'
import { useReceiptPhotoUrls } from '../../core/receipts/hooks'
import { breakdown } from '../../core/receipts/read'
import type { GroceryTrip } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { ErrorText } from '../../ui/ErrorText'
import { MoneyField } from '../../ui/MoneyField'
import { Sheet } from '../../ui/Sheet'

/**
 * A grocery trip: the receipt total and the store, both optional (an empty
 * trip isn't saved). Used after Going shopping, and to add or fix one from
 * Food spending. A new trip offers 📷 Scan the receipt (`back` is where the
 * receipt screen returns to); a scanned one shows its photos and breakdown.
 */
export function TripSheet({
  trip,
  title = 'Grocery trip 🛒',
  intro,
  skipLabel,
  back = '/kitchen/meals/spending',
  onClose,
  onDone,
}: {
  trip?: GroceryTrip
  title?: string
  intro?: string
  skipLabel?: string
  back?: string
  onClose: () => void
  onDone?: () => void
}) {
  const navigate = useNavigate()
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
      {!trip && aiSortingOn() && (
        <>
          <button
            type="button"
            onClick={() => navigate('/kitchen/meals/receipt', { state: { back } })}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-emerald-500 bg-emerald-50 py-3.5 font-extrabold text-emerald-800"
          >
            <Camera aria-hidden className="size-5" /> Scan the receipt
          </button>
          <p className="-mt-2 text-center text-xs text-stone-500">Fills in the total, puts food away and ticks off the list.</p>
          <p className="text-center text-xs font-semibold text-stone-400">or type it</p>
        </>
      )}
      {/* ?. : trips saved before the receipts migration ran have neither */}
      {trip && ((trip.receipt_paths?.length ?? 0) > 0 || (trip.items?.length ?? 0) > 0) && <ReceiptDetails trip={trip} />}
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

/** A scanned trip: its receipt photos (tap to open full size) and what it was spent on. */
function ReceiptDetails({ trip }: { trip: GroceryTrip }) {
  const urls = useReceiptPhotoUrls(trip.receipt_paths)
  const parts = breakdown(trip.items, money(trip.tax))
  return (
    <div className="flex gap-3">
      {trip.receipt_paths.map((p, i) => {
        const url = urls.data?.[p]
        return url ? (
          <a key={p} href={url} target="_blank" rel="noreferrer" className="shrink-0">
            <img src={url} alt={`Receipt photo ${i + 1}`} className="h-24 w-16 rounded-lg object-cover object-top ring-1 ring-stone-200" />
          </a>
        ) : (
          <span key={p} className="h-24 w-16 shrink-0 rounded-lg bg-stone-100" />
        )
      })}
      <div className="min-w-0 text-xs leading-relaxed text-stone-600">
        {trip.items.length > 0 && <p className="font-semibold text-stone-800">{trip.items.length} items</p>}
        {parts.map((p) => `${p.label} ${dollars(p.amount)}`).join(' · ')}
      </div>
    </div>
  )
}
