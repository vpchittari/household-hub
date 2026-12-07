import { useCallback, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ChevronLeft, Plus } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { freshnessRank, getFreshness } from '../../core/kitchen/freshness'
import { useFoodItems, usePhotoUrls } from '../../core/kitchen/hooks'
import { isPlace, placeOf } from '../../core/kitchen/places'
import { buttonClass } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { FoodTile } from './FoodTile'
import { PlaceArt } from './PlaceArt'

/** /kitchen/:place: everything in the fridge (or pantry…), oldest first, with what ran out at the bottom. */
export function PlaceScreen() {
  const { place: key } = useParams()
  const { household } = useHousehold()
  const food = useFoodItems(household.id)
  const location = useLocation()
  const [message, setMessage] = useState<string | null>((location.state as { message?: string } | null)?.message ?? null)
  const closeToast = useCallback(() => setMessage(null), [])
  const [showOut, setShowOut] = useState(false)

  const items = (food.data ?? []).filter((i) => i.place === key)
  const photos = usePhotoUrls(items.map((i) => i.photo_path))

  if (!isPlace(key)) {
    return (
      <Card title="Not found">
        <Link to="/kitchen" className="font-semibold text-brand-700 underline">
          Back to the kitchen
        </Link>
      </Card>
    )
  }

  const place = placeOf(key)
  const now = new Date()
  const inStock = items
    .filter((i) => i.level !== 'out')
    .map((item) => ({ item, rank: freshnessRank(getFreshness(item, now)) }))
    .sort((a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name))
    .map(({ item }) => item)
  const ranOut = items.filter((i) => i.level === 'out')
  const urlOf = (path: string | null) => (path ? photos.data?.[path] : undefined)

  return (
    <>
      <Link to="/kitchen" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Kitchen
      </Link>
      <div className={`flex items-center gap-3 rounded-3xl p-3 ${place.tint}`}>
        <PlaceArt place={place.key} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{place.label}</h1>
          <p className="text-sm text-stone-600">{inStock.length ? `${inStock.length} in stock` : 'Empty'}</p>
        </div>
        <Link to={`/kitchen/add?place=${place.key}`} className={buttonClass('primary', 'px-3 text-sm')}>
          <Plus aria-hidden className="size-4" /> Add
        </Link>
      </div>
      <ErrorText error={food.error ?? photos.error} />

      {food.isSuccess && inStock.length === 0 && (
        <p className="py-6 text-center text-stone-500">
          <span className="block text-4xl" aria-hidden>
            🕸️
          </span>
          Nothing here yet.
        </p>
      )}

      <ul className="grid grid-cols-3 gap-2.5">
        {inStock.map((item) => (
          <li key={item.id}>
            <FoodTile item={item} photoUrl={urlOf(item.photo_path)} now={now} />
          </li>
        ))}
      </ul>

      {ranOut.length > 0 && (
        <section className="space-y-2">
          <button type="button" onClick={() => setShowOut((v) => !v)} className="px-1 text-sm font-bold tracking-wide text-stone-500 uppercase">
            Ran out · {ranOut.length} {showOut ? '▾' : '▸'}
          </button>
          {showOut && (
            <ul className="grid grid-cols-3 gap-2.5">
              {ranOut.map((item) => (
                <li key={item.id}>
                  <FoodTile item={item} photoUrl={urlOf(item.photo_path)} now={now} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {message && <Toast message={message} onClose={closeToast} />}
    </>
  )
}
