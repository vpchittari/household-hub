import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useAddShopping, useDeleteShopping, useShopping, useToggleBought } from '../../core/notes/hooks'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'

/**
 * The one shared shopping list. Notes like "out of tissues" add to it; you
 * can also add things here. Ticked items stay at the bottom for a week.
 */
export function ShoppingList() {
  const { household, member } = useHousehold()
  const shopping = useShopping(household.id)
  const add = useAddShopping(household.id)
  const toggle = useToggleBought(household.id)
  const remove = useDeleteShopping(household.id)
  const [name, setName] = useState('')

  const items = shopping.data ?? []
  const toBuy = items.filter((i) => !i.bought_at)
  const bought = items.filter((i) => i.bought_at)

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    const names = name
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean)
      .map((n) => n.charAt(0).toUpperCase() + n.slice(1))
    if (names.length) add.mutate(names, { onSuccess: () => setName('') })
  }

  const row = (item: (typeof items)[number]) => (
    <li key={item.id} className="flex items-center gap-3 py-1.5">
      <label className="flex min-w-0 flex-1 items-center gap-3">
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
      <button
        type="button"
        aria-label={`Remove ${item.name}`}
        onClick={() => remove.mutate(item.id)}
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-stone-300 hover:bg-stone-100 hover:text-stone-500"
      >
        <X aria-hidden className="size-4" />
      </button>
    </li>
  )

  return (
    <Card title={`Shopping list 🛒${toBuy.length ? ` · ${toBuy.length}` : ''}`}>
      <form onSubmit={handleAdd} className="mb-2 flex gap-2">
        <label htmlFor="shopping-add" className="sr-only">
          Add to the list
        </label>
        <input
          id="shopping-add"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add things, e.g. tissues, bread"
          enterKeyHint="done"
          className="block min-h-11 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-base placeholder:text-stone-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
        />
        <Button type="submit" className="shrink-0 px-3" disabled={!name.trim()} aria-label="Add to list">
          <Plus aria-hidden className="size-5" />
        </Button>
      </form>
      {shopping.isSuccess && toBuy.length === 0 && <p className="py-2 text-sm text-stone-500">Nothing to buy. 🎉</p>}
      <ul className="divide-y divide-stone-100">{toBuy.map(row)}</ul>
      {bought.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-stone-500">Bought this week · {bought.length}</summary>
          <ul className="divide-y divide-stone-100">{bought.map(row)}</ul>
        </details>
      )}
      <ErrorText error={shopping.error ?? add.error ?? toggle.error ?? remove.error} />
    </Card>
  )
}
