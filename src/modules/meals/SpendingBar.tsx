import { dollars, spending } from '../../core/meals/plan'
import type { GroceryTrip, MealSlot } from '../../lib/database.types'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** The month's total, a bar split three ways, and a line for each: groceries, delivery, eating out. */
export function SpendingBar({ slots, trips, from, to }: { slots: MealSlot[]; trips: GroceryTrip[]; from: string; to: string }) {
  const s = spending(slots, trips, from, to)
  const parts = [
    { key: 'groceries', label: '🛒 Groceries', detail: plural(s.trips, 'trip', 'trips'), amount: s.groceries, colour: '#16a34a' },
    { key: 'delivery', label: '🛵 Delivery', detail: plural(s.orders, 'order', 'orders'), amount: s.delivery, colour: '#f97316' },
    { key: 'out', label: '🍽️ Eating out', detail: plural(s.outings, 'time', 'times'), amount: s.out, colour: '#e11d48' },
  ]
  return (
    <div>
      <p className="mt-1 text-[26px] leading-tight font-extrabold">
        {dollars(s.total)}
      </p>
      <div role="img" aria-label={parts.map((p) => `${p.label.slice(3)}: ${dollars(p.amount)}`).join(', ')} className="my-2 flex h-3 overflow-hidden rounded-full bg-stone-100">
        {s.total > 0 && parts.map((p) => p.amount > 0 && <span key={p.key} style={{ flexBasis: `${(p.amount / s.total) * 100}%`, backgroundColor: p.colour }} />)}
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
        {parts.map((p) => (
          <div key={p.key} className="contents">
            <dt>
              <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-full" style={{ backgroundColor: p.colour }} />
              {p.label} <span className="text-stone-500">· {p.detail}</span>
            </dt>
            <dd className="text-right font-bold">{dollars(p.amount)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
