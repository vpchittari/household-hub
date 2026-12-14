import { Link } from 'react-router-dom'

const TABS = [
  { key: 'food', label: 'Food', to: '/kitchen' },
  { key: 'meals', label: 'Meals', to: '/kitchen/meals' },
  { key: 'recipes', label: 'Recipes', to: '/kitchen/meals/recipes' },
] as const

/** Food · Meals · Recipes at the top of the Kitchen tab (Meals and Recipes come from the meals module). */
export function KitchenTabs({ current }: { current: (typeof TABS)[number]['key'] }) {
  return (
    <nav aria-label="Kitchen" className="grid grid-cols-3 rounded-2xl bg-stone-200/60 p-1">
      {TABS.map((t) => (
        <Link
          key={t.key}
          to={t.to}
          aria-current={t.key === current ? 'page' : undefined}
          className={`rounded-xl py-1.5 text-center text-sm font-bold ${t.key === current ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  )
}
