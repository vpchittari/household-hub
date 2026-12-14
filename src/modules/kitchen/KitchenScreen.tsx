import { useCallback, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useHousehold } from '../../core/household/HouseholdContext'
import { freshnessLabel, freshnessRank, getFreshness, needsUsing } from '../../core/kitchen/freshness'
import { useFoodItems, usePhotoUrls } from '../../core/kitchen/hooks'
import { PLACES } from '../../core/kitchen/places'
import { buttonClass } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { foodIcon, FoodPicture } from './FoodTile'
import { KitchenTabs } from './KitchenTabs'
import { PlaceArt } from './PlaceArt'

/**
 * The Kitchen tab: "Just shopped", what to use soon, and a card for each
 * place (fridge, freezer…) to tap into.
 */
export function KitchenScreen() {
  const { household } = useHousehold()
  const food = useFoodItems(household.id)
  const location = useLocation()
  const [message, setMessage] = useState<string | null>((location.state as { message?: string } | null)?.message ?? null)
  const closeToast = useCallback(() => setMessage(null), [])

  const now = new Date()
  const inStock = (food.data ?? []).filter((i) => i.level !== 'out')
  const useSoon = inStock
    .map((item) => ({ item, fresh: getFreshness(item, now) }))
    .filter(({ fresh }) => needsUsing(fresh))
    .sort((a, b) => freshnessRank(a.fresh) - freshnessRank(b.fresh))
  const photos = usePhotoUrls(useSoon.map(({ item }) => item.photo_path))

  return (
    <>
      <div className="pt-2">
        <h1 className="text-2xl font-bold">Kitchen 🍳</h1>
        {food.isSuccess && <p className="text-sm text-stone-500">{inStock.length ? `${inStock.length} things in stock` : 'Nothing in stock yet'}</p>}
      </div>
      <KitchenTabs current="food" />

      <Link to="add" className={buttonClass('primary', 'w-full min-h-14 text-lg')}>
        🛒 Just shopped
      </Link>
      <ErrorText error={food.error} />

      {useSoon.length > 0 && (
        <Card title="Use soon ⏳">
          <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {useSoon.map(({ item, fresh }) => (
              <li key={item.id} className="w-20 shrink-0">
                <Link to={`item/${item.id}`} className="block text-center">
                  <span className="block size-20 overflow-hidden rounded-2xl bg-stone-50 ring-1 ring-stone-900/5">
                    <FoodPicture item={item} photoUrl={item.photo_path ? photos.data?.[item.photo_path] : undefined} />
                  </span>
                  <span className="mt-1 block truncate text-xs font-semibold">{item.name}</span>
                  <span className={`block text-xs ${fresh.kind === 'old' ? 'text-rose-700' : 'text-amber-700'}`}>{freshnessLabel(fresh)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ul className="grid grid-cols-2 gap-3">
        {PLACES.map((place) => {
          const here = inStock.filter((i) => i.place === place.key)
          const soon = here.filter((i) => needsUsing(getFreshness(i, now))).length
          return (
            <li key={place.key}>
              <Link
                to={place.key}
                className={`flex h-full flex-col rounded-3xl p-3 shadow-soft ring-1 ring-stone-900/5 transition-transform active:scale-95 ${place.tint}`}
              >
                <PlaceArt place={place.key} size={52} />
                <span className="mt-1 font-bold">{place.label}</span>
                <span className="text-sm text-stone-600">
                  {here.length === 0 ? 'Empty' : `${here.length} ${here.length === 1 ? 'thing' : 'things'}`}
                </span>
                {soon > 0 && <span className="text-xs font-semibold text-amber-700">⏳ {soon} to use soon</span>}
                {here.length > 0 && (
                  <span aria-hidden className="mt-1 truncate text-base tracking-tight">
                    {here.slice(0, 6).map(foodIcon).join('')}
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>

      {message && <Toast message={message} onClose={closeToast} />}
    </>
  )
}
