import { Link } from 'react-router-dom'
import { useHousehold } from '../../core/household/HouseholdContext'
import { freshnessLabel, freshnessRank, getFreshness, needsUsing } from '../../core/kitchen/freshness'
import { useFoodItems } from '../../core/kitchen/hooks'
import { Card } from '../../ui/Card'
import { foodIcon } from './FoodTile'

/** On Home: the 3 things most in need of using up. */
export default function KitchenHomeCard() {
  const { household } = useHousehold()
  const food = useFoodItems(household.id)
  if (!food.isSuccess) return null

  const now = new Date()
  const inStock = food.data.filter((i) => i.level !== 'out')
  const useSoon = inStock
    .map((item) => ({ item, fresh: getFreshness(item, now) }))
    .filter(({ fresh }) => needsUsing(fresh))
    .sort((a, b) => freshnessRank(a.fresh) - freshnessRank(b.fresh))

  return (
    <Card title="Kitchen 🍳">
      {inStock.length === 0 ? (
        <p className="text-sm text-stone-600">Nothing in stock yet. Add your groceries after shopping. 🛒</p>
      ) : useSoon.length === 0 ? (
        <p className="text-sm font-medium text-emerald-700">Everything's fresh! 🥬</p>
      ) : (
        <ul className="space-y-2">
          {useSoon.slice(0, 3).map(({ item, fresh }) => (
            <li key={item.id}>
              <Link to={`/kitchen/item/${item.id}`} className="flex items-center gap-2 text-sm">
                <span aria-hidden className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-base">
                  {foodIcon(item)}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                <span className={`shrink-0 ${fresh.kind === 'old' ? 'text-rose-700' : 'text-amber-700'}`}>{freshnessLabel(fresh)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link to="/kitchen" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
        {useSoon.length > 3 ? `See all ${useSoon.length} to use soon` : 'Open kitchen'}
      </Link>
    </Card>
  )
}
