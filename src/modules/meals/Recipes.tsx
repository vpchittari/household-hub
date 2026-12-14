import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useFoodItems } from '../../core/kitchen/hooks'
import { useDeleteMeal, useMeals, useSaveMeal } from '../../core/meals/hooks'
import { guessMealIcon } from '../../core/meals/icons'
import { inStock, mealCounts } from '../../core/meals/plan'
import type { Meal } from '../../lib/database.types'
import { Button, buttonClass } from '../../ui/Button'
import { ErrorText } from '../../ui/ErrorText'
import { NumberField } from '../../ui/NumberField'
import { TextField } from '../../ui/TextField'
import { KitchenTabs } from '../kitchen/KitchenTabs'
import { useRecentSlots } from './shared'

function details(m: Meal, eaten: number) {
  const recipe = [m.cook_minutes && `${m.cook_minutes} min`, m.effort && `effort ${m.effort}`, m.makes > 1 && `♻️ makes ${m.makes}`].filter(Boolean)
  if (recipe.length === 0) recipe.push(m.ingredients || m.notes ? 'recipe' : 'No recipe')
  return [...recipe, eaten > 0 && `eaten ${eaten}× lately`].filter(Boolean).join(' · ')
}

/** Kitchen → Recipes: every meal, most eaten first. A recipe is optional: "Cereal" is fine as it is. */
export function RecipesScreen() {
  const { household } = useHousehold()
  const meals = useMeals(household.id)
  const recent = useRecentSlots()
  const [search, setSearch] = useState('')
  const counts = mealCounts(recent.data ?? [])
  const q = search.trim().toLowerCase()
  const list = (meals.data ?? [])
    .filter((m) => !q || m.name.toLowerCase().includes(q) || m.ingredients.toLowerCase().includes(q))
    .sort((a, b) => (counts.get(b.name.toLowerCase()) ?? 0) - (counts.get(a.name.toLowerCase()) ?? 0) || a.name.localeCompare(b.name))

  return (
    <>
      <h1 className="pt-2 text-2xl font-bold">Kitchen 🍳</h1>
      <KitchenTabs current="recipes" />
      <div className="flex gap-2">
        <input
          type="search"
          aria-label="Search meals"
          placeholder="🔍 Search meals or ingredients"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="block min-h-11 min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 text-base placeholder:text-stone-400 focus:border-brand-600 focus:outline-none"
        />
        <Link to="new" className={buttonClass('primary', 'shrink-0')}>
          <Plus aria-hidden className="size-4" /> Add
        </Link>
      </div>
      <ErrorText error={meals.error} />
      {meals.isSuccess && meals.data.length === 0 && (
        <p className="px-1 text-sm text-stone-500">No meals yet. Add one here, or plan a meal in Meals: anything you type there is saved here too.</p>
      )}
      <ul className="divide-y divide-stone-100 rounded-3xl bg-white px-3 shadow-soft ring-1 ring-stone-900/5">
        {list.map((m) => (
          <li key={m.id}>
            <Link to={m.id} className="flex items-center gap-3 py-2.5">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-stone-50 text-2xl">
                {m.icon || '🍽️'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{m.name}</span>
                <span className="block truncate text-xs text-stone-500">{details(m, counts.get(m.name.toLowerCase()) ?? 0)}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-stone-300" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

/** /kitchen/meals/recipes/:mealId (or `new`): a meal and its optional recipe. */
export function RecipeForm() {
  const { mealId = 'new' } = useParams()
  const { household } = useHousehold()
  const meals = useMeals(household.id)
  if (mealId !== 'new' && !meals.isSuccess) return <ErrorText error={meals.error} />
  const meal = meals.data?.find((m) => m.id === mealId)
  if (mealId !== 'new' && !meal) return <p className="pt-4 text-sm text-stone-500">That meal was deleted.</p>
  return <RecipeFields key={mealId} meal={meal} />
}

function RecipeFields({ meal }: { meal?: Meal }) {
  const { household } = useHousehold()
  const navigate = useNavigate()
  const save = useSaveMeal(household.id)
  const remove = useDeleteMeal(household.id)
  const food = useFoodItems(household.id)
  const [name, setName] = useState(meal?.name ?? '')
  const [icon, setIcon] = useState(meal?.icon ?? '')
  const [minutes, setMinutes] = useState<number | null>(meal?.cook_minutes ?? null)
  const [effort, setEffort] = useState<number | null>(meal?.effort ?? null)
  const [makes, setMakes] = useState<number | null>(meal?.makes ?? 1)
  const [ingredients, setIngredients] = useState(meal?.ingredients ?? '')
  const [notes, setNotes] = useState(meal?.notes ?? '')
  const lines = ingredients.split('\n').map((l) => l.trim()).filter(Boolean)
  const back = () => navigate('/kitchen/meals/recipes')

  const submit = () =>
    save.mutate(
      {
        id: meal?.id,
        draft: { name, icon: icon.trim() || guessMealIcon(name), cook_minutes: minutes, effort, makes: makes ?? 1, ingredients: lines.join('\n'), notes: notes.trim() },
      },
      { onSuccess: back },
    )

  return (
    <>
      <Link to="/kitchen/meals/recipes" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Recipes
      </Link>
      <h1 className="text-2xl font-bold">{meal ? meal.name : 'Add a meal'}</h1>
      <form
        className="space-y-4 rounded-3xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) submit()
        }}
      >
        <div className="grid grid-cols-[4.5rem_1fr] gap-3">
          <TextField label="Icon" value={icon} placeholder={guessMealIcon(name)} maxLength={8} onChange={(e) => setIcon(e.target.value)} />
          <TextField label="Name" value={name} required maxLength={80} placeholder="e.g. Chicken curry" onChange={(e) => setName(e.target.value)} />
        </div>
        <p className="-mt-2 text-sm text-stone-500">Everything below is optional.</p>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Cook time (min)" value={minutes} onChange={setMinutes} min={1} max={1440} optional placeholder="e.g. 45" />
          <NumberField label="Effort (1–10)" value={effort} onChange={setEffort} min={1} max={10} optional placeholder="e.g. 5" />
        </div>
        <div>
          <label htmlFor="recipe-ingredients" className="mb-1 block text-sm font-medium text-stone-700">
            Ingredients <span className="text-xs text-stone-400">one per line</span>
          </label>
          <textarea
            id="recipe-ingredients"
            rows={5}
            value={ingredients}
            maxLength={4000}
            onChange={(e) => setIngredients(e.target.value)}
            placeholder={'2 lb chicken thighs\n1 onion\ncurry paste\nrice'}
            className="block w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base placeholder:text-stone-400 focus:border-brand-600 focus:outline-none"
          />
          {lines.length > 0 && food.isSuccess && (
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="In the kitchen">
              {lines.map((l, i) => {
                const have = inStock(l, food.data)
                return (
                  <li key={i} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${have ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : 'bg-stone-50 text-stone-500 ring-1 ring-stone-200'}`}>
                    {have ? '✓ ' : ''}
                    {l}
                  </li>
                )
              })}
            </ul>
          )}
          {lines.length > 0 && <p className="mt-1 text-xs text-stone-500">✓ = in the kitchen now.</p>}
        </div>
        <div>
          <label htmlFor="recipe-notes" className="mb-1 block text-sm font-medium text-stone-700">
            Notes or link
          </label>
          <textarea
            id="recipe-notes"
            rows={3}
            value={notes}
            maxLength={4000}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Steps, or a link to the recipe"
            className="block w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base placeholder:text-stone-400 focus:border-brand-600 focus:outline-none"
          />
        </div>
        <NumberField label="♻️ Meal prep: one cook makes how many meals?" value={makes} onChange={setMakes} min={1} max={14} hint="More than 1 offers to fill the next lunches and dinners with leftovers." />
        <ErrorText error={save.error ?? remove.error} />
        <Button type="submit" className="w-full" busy={save.isPending} disabled={!name.trim()}>
          Save
        </Button>
        {meal && (
          <button
            type="button"
            onClick={() => window.confirm(`Delete ${meal.name}? Meals already planned keep their name.`) && remove.mutate(meal.id, { onSuccess: back })}
            className="block w-full text-center text-sm font-semibold text-rose-700 underline"
          >
            Delete this meal
          </button>
        )}
      </form>
    </>
  )
}
