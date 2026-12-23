import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, Plus } from 'lucide-react'
import { isToday } from 'date-fns'
import { useSupplies } from '../../core/cats/hooks'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useFoodItems } from '../../core/kitchen/hooks'
import { useAddShopping, useShopping, useShoppingHistory } from '../../core/notes/hooks'
import { buildSuggestions, type Suggestion } from '../../core/notes/shopping'
import { buttonClass } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { TripSheet } from '../meals/TripSheet'
import { ShoppingRow } from './ShoppingList'

/**
 * /notes/shopping: the list to take to the store. Groceries plus anything
 * on "Get soon", then suggestions: kitchen food that's out or low, cat
 * supplies running out, and things you buy often. Tick things off as they
 * go in the cart. Done shopping asks for the receipt total and store (both
 * optional) for food spending.
 */
export function GoingShoppingScreen() {
  const { household } = useHousehold()
  const shopping = useShopping(household.id)
  const history = useShoppingHistory(household.id)
  const food = useFoodItems(household.id)
  const supplies = useSupplies(household.id)
  const add = useAddShopping(household.id)
  const navigate = useNavigate()
  const [done, setDone] = useState(false)

  const forTheShop = (shopping.data ?? []).filter((i) => i.list !== 'wishlist')
  const toBuy = forTheShop.filter((i) => !i.bought_at).sort((a, b) => Number(b.list === 'urgent') - Number(a.list === 'urgent'))
  const inCart = forTheShop.filter((i) => i.bought_at && isToday(new Date(i.bought_at)))
  const suggestions = buildSuggestions({
    food: food.data ?? [],
    supplies: supplies.data ?? [],
    history: history.data ?? [],
    onList: (shopping.data ?? []).filter((i) => !i.bought_at).map((i) => i.name),
    now: new Date(),
  })

  return (
    <>
      <Link to="/notes?show=buy" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> To buy
      </Link>
      <h1 className="text-2xl font-bold">Going shopping 🛍️</h1>

      <Card title={`On the list${toBuy.length ? ` · ${toBuy.length}` : ''}`}>
        {shopping.isSuccess && toBuy.length === 0 && <p className="py-2 text-sm text-stone-500">The list is empty. Add from the suggestions below.</p>}
        <ul className="divide-y divide-stone-100">
          {toBuy.map((item) => (
            <ShoppingRow key={item.id} item={item} canMove={false} />
          ))}
        </ul>
        {inCart.length > 0 && (
          <>
            <p className="mt-3 text-sm font-semibold text-stone-500">In the cart · {inCart.length}</p>
            <ul className="divide-y divide-stone-100">
              {inCart.map((item) => (
                <ShoppingRow key={item.id} item={item} canMove={false} />
              ))}
            </ul>
          </>
        )}
        <ErrorText error={shopping.error} />
      </Card>

      <Card title="Suggested">
        {suggestions.length === 0 ? (
          <p className="text-sm text-stone-500">No suggestions right now. Things that run low in the kitchen or cat supplies show up here.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {suggestions.map((s) => (
              <SuggestionRow key={`${s.source}-${s.name}`} suggestion={s} onAdd={() => add.mutate({ names: [s.name], list: 'grocery' })} />
            ))}
          </ul>
        )}
        <ErrorText error={add.error ?? food.error ?? supplies.error ?? history.error} />
      </Card>

      <button type="button" onClick={() => setDone(true)} className={buttonClass('primary', 'w-full min-h-12')}>
        ✓ Done shopping
      </button>
      {done && (
        <TripSheet
          title="Done shopping 🛒"
          intro={`${inCart.length ? `${inCart.length} ${inCart.length === 1 ? 'thing' : 'things'} ticked off. ` : ''}Add the receipt? Both optional.`}
          skipLabel="Skip"
          back="/notes?show=buy"
          onClose={() => setDone(false)}
          onDone={() => navigate('/notes?show=buy')}
        />
      )}

      <Link to="/kitchen/add" className="block px-1 text-center text-sm font-semibold text-brand-700 underline">
        Back home? Put the groceries away in Kitchen
      </Link>
    </>
  )
}

const SOURCE_ICON: Record<Suggestion['source'], string> = { kitchen: '🥫', cats: '🐱', before: '🔁' }

function SuggestionRow({ suggestion, onAdd }: { suggestion: Suggestion; onAdd: () => void }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-stone-50 text-xl">
        {suggestion.icon || SOURCE_ICON[suggestion.source]}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{suggestion.name}</span>
        <span className="block truncate text-xs text-stone-500">{suggestion.reason}</span>
      </span>
      <button
        type="button"
        onClick={onAdd}
        aria-label={`Add ${suggestion.name} to the list`}
        className="flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200 active:scale-95"
      >
        <Plus aria-hidden className="size-4" /> Add
      </button>
    </li>
  )
}
