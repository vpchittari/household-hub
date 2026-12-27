import { useState } from 'react'
import { isSpend, sum, totalsBy } from '../../../src/core/money/sort'
import { useMoney } from '../data'
import { Card, dayName, field, money, Pill } from '../ui'

/** Tags (#Mom, #gift…): how much went to each, and on what. */
export function TagsScreen() {
  const { parts: rows } = useMoney()
  const years = [...new Set(rows.map((r) => r.date.slice(0, 4)))].sort().reverse()
  const [year, setYear] = useState(years[0] ?? String(new Date().getFullYear()))
  const tagged = rows.filter((r) => r.date.startsWith(year) && isSpend(r) && r.tags.length)
  const tags = totalsBy(tagged.flatMap((r) => r.tags.map((tag) => ({ ...r, tag }))), (r) => r.tag)
  const [open, setOpen] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">🏷️ Tags</h1>
        <select aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)} className={`${field} w-auto py-1.5`}>
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      {tags.length === 0 && <Card>No tags yet. Add one (like #Mom or #gift) when you fix a transaction.</Card>}
      <div className="grid grid-cols-2 gap-4">
        {tags.map((t) => {
          const items = tagged.filter((r) => r.tags.includes(t.key))
          return (
            <Card key={t.key}>
              <button type="button" className="flex w-full items-center justify-between" onClick={() => setOpen(open === t.key ? null : t.key)} aria-expanded={open === t.key}>
                <span>
                  <Pill tone="violet">#{t.key}</Pill> <span className="text-sm text-stone-500">{t.count} things · {money(sum(items.filter((r) => r.personal)))} personal</span>
                </span>
                <b className="text-lg">{money(t.amount)}</b>
              </button>
              {open === t.key && (
                <ul className="mt-2 divide-y divide-stone-100 text-sm">
                  {items.map((r) => (
                    <li key={r.id} className="flex justify-between py-1.5">
                      <span>
                        {dayName(r.date)} · <b>{r.store}</b> {r.note && <span className="text-stone-500">· {r.note}</span>}
                      </span>
                      <span>{money(r.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
