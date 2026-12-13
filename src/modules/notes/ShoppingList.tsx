import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRightLeft, Plus, ShoppingBag, X } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useAddShopping, useDeleteShopping, useMoveShopping, useShopping, useToggleBought } from '../../core/notes/hooks'
import { isShoppingList, listOf, SHOPPING_LISTS } from '../../core/notes/shopping'
import type { ShoppingItem, ShoppingListKey } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'

/** "tissues, bread" → ["Tissues", "Bread"]. */
export function splitNames(text: string): string[] {
  return text
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean)
    .map((n) => n.charAt(0).toUpperCase() + n.slice(1))
}

/**
 * The three shared shopping lists (Groceries, Get soon, Wishlist), one tab
 * each. The open tab is in the address (?list=urgent) so Home can link to it.
 * Notes like "out of tissues" add to them; you can also add things here.
 * Ticked items stay at the bottom for a week.
 */
export function ShoppingList() {
  const { household } = useHousehold()
  const shopping = useShopping(household.id)
  const add = useAddShopping(household.id)
  const [params, setParams] = useSearchParams()
  const listParam = params.get('list')
  const list: ShoppingListKey = isShoppingList(listParam) ? listParam : 'grocery'
  const info = listOf(list)
  const [name, setName] = useState('')

  const items = (shopping.data ?? []).filter((i) => i.list === list)
  const toBuy = items.filter((i) => !i.bought_at)
  const bought = items.filter((i) => i.bought_at)
  const openCount = (key: ShoppingListKey) => (shopping.data ?? []).filter((i) => i.list === key && !i.bought_at).length

  function pick(key: ShoppingListKey) {
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        if (key === 'grocery') next.delete('list')
        else next.set('list', key)
        return next
      },
      { replace: true },
    )
  }

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    const names = splitNames(name)
    if (names.length) add.mutate({ names, list }, { onSuccess: () => setName('') })
  }

  return (
    <Card>
      <div role="tablist" aria-label="Shopping lists" className="mb-3 grid grid-cols-3 gap-1 rounded-2xl bg-stone-100 p-1">
        {SHOPPING_LISTS.map((l) => {
          const n = openCount(l.key)
          const on = l.key === list
          return (
            <button
              key={l.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => pick(l.key)}
              className={`relative flex min-h-11 flex-col items-center justify-center rounded-xl px-1 text-[13px] leading-tight font-semibold transition-colors ${
                on ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
              }`}
            >
              <span aria-hidden className="text-base">
                {l.icon}
              </span>
              {l.label}
              {n > 0 && (
                <span className={`absolute top-1 right-1.5 min-w-5 rounded-full px-1 text-[11px] ${on ? 'bg-brand-700 text-white' : 'bg-stone-200 text-stone-600'}`}>
                  {n}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <p className="mb-2 text-sm text-stone-500">{info.blurb}</p>

      {list === 'grocery' && (
        <Link
          to="/notes/shopping"
          className="mb-3 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 font-semibold text-white transition-transform active:scale-[0.98]"
        >
          <ShoppingBag aria-hidden className="size-5" /> Going shopping
        </Link>
      )}

      <form onSubmit={handleAdd} className="mb-2 flex gap-2">
        <label htmlFor="shopping-add" className="sr-only">
          Add to {info.label}
        </label>
        <input
          id="shopping-add"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={list === 'wishlist' ? 'e.g. new blender, plant stand' : list === 'urgent' ? 'e.g. batteries, stamps' : 'Add things, e.g. tissues, bread'}
          enterKeyHint="done"
          className="block min-h-11 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-base placeholder:text-stone-400 focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-100 focus:outline-none"
        />
        <Button type="submit" className="shrink-0 px-3" disabled={!name.trim()} aria-label={`Add to ${info.label}`}>
          <Plus aria-hidden className="size-5" />
        </Button>
      </form>

      {shopping.isSuccess && toBuy.length === 0 && <p className="py-2 text-sm text-stone-500">{info.empty}</p>}
      <ul className="divide-y divide-stone-100">
        {toBuy.map((item) => (
          <ShoppingRow key={item.id} item={item} />
        ))}
      </ul>
      {bought.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-stone-500">Bought this week · {bought.length}</summary>
          <ul className="divide-y divide-stone-100">
            {bought.map((item) => (
              <ShoppingRow key={item.id} item={item} />
            ))}
          </ul>
        </details>
      )}
      <ErrorText error={shopping.error ?? add.error} />
    </Card>
  )
}

/** One thing to buy: tick it off, move it to another list, or remove it. */
export function ShoppingRow({ item, canMove = true }: { item: ShoppingItem; canMove?: boolean }) {
  const { household, member } = useHousehold()
  const toggle = useToggleBought(household.id)
  const move = useMoveShopping(household.id)
  const remove = useDeleteShopping(household.id)
  const error = toggle.error ?? move.error ?? remove.error

  return (
    <li className="py-1.5">
      <div className="flex items-center gap-2">
        <label className="flex min-h-10 min-w-0 flex-1 items-center gap-3">
          <input
            type="checkbox"
            checked={!!item.bought_at}
            onChange={() => toggle.mutate({ item, memberId: member.id })}
            className="size-6 shrink-0 accent-brand-700"
          />
          <span className={`truncate ${item.bought_at ? 'text-stone-400 line-through' : 'font-medium'}`}>{item.name}</span>
        </label>
        {item.note_id && !item.bought_at && (
          <Link to={`/notes/${item.note_id}`} className="shrink-0 text-xs text-stone-400 underline">
            note
          </Link>
        )}
        {canMove && !item.bought_at && (
          // A native menu: on iPhone it opens the system picker.
          <label className="relative flex size-9 shrink-0 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100">
            <ArrowRightLeft aria-hidden className="size-4" />
            <select
              aria-label={`Move ${item.name} to`}
              value={item.list}
              onChange={(e) => move.mutate({ id: item.id, list: e.target.value as ShoppingListKey })}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              {SHOPPING_LISTS.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.icon} {l.label}
                  {l.key === 'urgent' ? ' (on Home)' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          aria-label={`Remove ${item.name}`}
          onClick={() => remove.mutate(item.id)}
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-stone-300 hover:bg-stone-100 hover:text-stone-500"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <ErrorText error={error} />
    </li>
  )
}
