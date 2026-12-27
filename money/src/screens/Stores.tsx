import { useState } from 'react'
import { CATEGORIES } from '../../../src/core/money/categories'
import { isSpend, totalsBy } from '../../../src/core/money/sort'
import type { Store } from '../../../src/core/money/stores'
import { useMoney } from '../data'
import { Card, field, ghostButton, money, Pill } from '../ui'

/**
 * Stores: where the money went (this year), and the shared store list:
 * each store's spellings, usual category, "always ask" and "watch".
 */
export function StoresScreen() {
  const { parts: rows, stores } = useMoney()
  const years = [...new Set(rows.map((r) => r.date.slice(0, 4)))].sort().reverse()
  const [year, setYear] = useState(years[0] ?? String(new Date().getFullYear()))
  const [editing, setEditing] = useState<(Store & { id?: string }) | null>(null)
  const spend = rows.filter((r) => r.date.startsWith(year) && isSpend(r))
  const byStore = totalsBy(spend, (r) => r.store)
  const byApp = totalsBy(spend, (r) => r.via)
  const listed = new Map(stores.map((s) => [s.name.toLowerCase(), s]))

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">🏬 Stores</h1>
        <select aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)} className={`${field} w-auto py-1.5`}>
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-[1fr_1.2fr] items-start gap-4">
        <div className="space-y-4">
          <Card title={`Spending by store · ${year}`}>
            <ol className="divide-y divide-stone-100 text-sm" aria-label="Spending by store">
              {byStore.slice(0, 40).map((s) => (
                <li key={s.key} className="flex items-center justify-between py-1.5">
                  <span>
                    {s.key} {listed.get(s.key.toLowerCase())?.watch && <Pill tone="teal">watching</Pill>}
                    <span className="ml-1 text-xs text-stone-400">{s.count}×</span>
                  </span>
                  <b>{money(s.amount)}</b>
                </li>
              ))}
            </ol>
          </Card>
          {byApp.length > 0 && (
            <Card title="Paid through an app">
              <ul className="divide-y divide-stone-100 text-sm">
                {byApp.map((s) => (
                  <li key={s.key} className="flex justify-between py-1.5">
                    <span>
                      {s.key} <span className="text-xs text-stone-400">{s.count}× · all places</span>
                    </span>
                    <b>{money(s.amount)}</b>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <Card title="Your store list (shared)" right={<button type="button" className={ghostButton} onClick={() => setEditing({ name: '', aliases: [], category: null, ask: false, watch: false })}>＋ Add a store</button>}>
          <p className="mb-2 text-xs text-stone-500">Spellings are matched ignoring capitals, spaces, dots and apostrophes. Changes here re-sort everything, on both Macs.</p>
          <table className="w-full text-sm" aria-label="Store list">
            <tbody>
              {stores.map((s) => (
                <tr key={s.id} className="border-t border-stone-100">
                  <td className="py-1.5 pr-2 font-bold">{s.name}</td>
                  <td className="pr-2 text-xs text-stone-500">{s.aliases.filter((a) => a !== s.name).join(' · ')}</td>
                  <td className="pr-2 whitespace-nowrap">{s.ask ? <Pill tone="amber">always ask</Pill> : s.category ? <Pill>{s.category}</Pill> : <span className="text-xs text-stone-400">no category</span>}</td>
                  <td className="pr-2">{s.watch && <Pill tone="teal">👁 watch</Pill>}</td>
                  <td>
                    <button type="button" className="text-xs font-bold text-brand-700 underline" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
      {editing && <StoreEditor store={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function StoreEditor({ store, onClose }: { store: Store & { id?: string }; onClose: () => void }) {
  const { saveStore, deleteStore } = useMoney()
  const [name, setName] = useState(store.name)
  const [aliases, setAliases] = useState(store.aliases.filter((a) => a !== store.name).join(', '))
  const [category, setCategory] = useState(store.category ?? '')
  const [ask, setAsk] = useState(store.ask)
  const [watch, setWatch] = useState(store.watch)
  const [problem, setProblem] = useState<string | null>(null)
  const save = async () => {
    try {
      const n = name.trim()
      const list = [n, ...aliases.split(',').map((a) => a.trim()).filter((a) => a && a.toLowerCase() !== n.toLowerCase())]
      await saveStore({ id: store.id, name: n, aliases: [...new Set(list)], category: category || null, ask, watch })
      onClose()
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <div role="dialog" aria-label={store.id ? `Edit ${store.name}` : 'Add a store'} className="fixed inset-0 z-10 flex items-center justify-center bg-stone-900/30 p-6" onClick={onClose}>
      <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-extrabold">{store.id ? store.name : 'Add a store'}</h2>
        <label className="block text-sm font-bold text-stone-700">
          Name
          <input className={`${field} mt-1 w-full`} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block text-sm font-bold text-stone-700">
          Other spellings <span className="font-normal text-stone-500">(commas between)</span>
          <input className={`${field} mt-1 w-full`} value={aliases} placeholder="TJ MAXX, T.J. MAXX" onChange={(e) => setAliases(e.target.value)} />
        </label>
        <label className="block text-sm font-bold text-stone-700">
          Usual category
          <select className={`${field} mt-1 w-full`} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">None</option>
            {CATEGORIES.map((c) => (
              <option key={c.name} value={c.name}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={ask} onChange={(e) => setAsk(e.target.checked)} className="size-4 accent-brand-700" /> Always ask what each purchase was (like Venmo or Wawa)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={watch} onChange={(e) => setWatch(e.target.checked)} className="size-4 accent-brand-700" /> Watch it on the Overview
        </label>
        {problem && <p className="text-sm text-rose-700">{problem}</p>}
        <div className="flex items-center justify-between pt-1">
          {store.id ? (
            <button
              type="button"
              className="text-sm font-bold text-rose-700 underline"
              onClick={async () => {
                if (confirm(`Remove ${store.name} from the store list?`)) {
                  await deleteStore(store.id!)
                  onClose()
                }
              }}
            >
              Remove
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={ghostButton} onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="rounded-xl bg-brand-700 px-4 py-2 font-extrabold text-white disabled:opacity-50" disabled={!name.trim()} onClick={save}>
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
