import { useMemo, useState } from 'react'
import { CATEGORIES, iconOf } from '../../../src/core/money/categories'
import { monthsIn, sum, type Sorted } from '../../../src/core/money/sort'
import { useMoney } from '../data'
import { dayName, field, money, monthName, Pill } from '../ui'
import { FixPanel } from './FixPanel'

export type TxFilter = { month?: string; category?: string; tag?: string; scope?: 'family' | 'personal' | 'both'; account?: string; search?: string }

const HOW: Partial<Record<Sorted['how'], string>> = { app: 'guessed from the app', chase: "Chase's guess", bank: 'bank rule', rule: 'built-in rule', credit: 'money back' }

/** Every transaction, or (sorting) only the ones still to sort. Click one to fix it. */
export function Transactions({ initial, sorting = false }: { initial: TxFilter; sorting?: boolean }) {
  const { rows } = useMoney()
  const [f, setF] = useState<TxFilter>(initial)
  const [selected, setSelected] = useState<string | null>(null)
  const [limit, setLimit] = useState(200)
  const months = monthsIn(rows)
  const years = [...new Set(months.map((m) => m.slice(0, 4)))]
  const accounts = [...new Set(rows.map((r) => r.account))].sort()

  const [order, setOrder] = useState<{ by: 'date' | 'amount'; down: boolean }>({ by: 'date', down: true })
  const shown = useMemo(() => {
    const q = f.search?.trim().toLowerCase()
    const list = rows.filter(
      (r) =>
        (!sorting || r.category === null) &&
        (!f.month || r.date.startsWith(f.month)) &&
        (!f.category || (f.category === '?' ? r.category === null : r.category === f.category || !!r.fix?.splits?.some((x) => x.category === f.category))) &&
        (!f.tag || r.tags.includes(f.tag)) &&
        (!f.scope || f.scope === 'both' || (f.scope === 'personal') === r.personal) &&
        (!f.account || r.account === f.account) &&
        (!q || [r.raw, r.store, r.memo, r.note, r.via ?? '', ...r.tags].some((s) => s.toLowerCase().includes(q))),
    )
    const by = order.by === 'amount' ? (a: Sorted, b: Sorted) => a.amount - b.amount : (a: Sorted, b: Sorted) => a.date.localeCompare(b.date)
    return list.sort((a, b) => (order.down ? -1 : 1) * by(a, b) || b.date.localeCompare(a.date))
  }, [rows, f, sorting, order])
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows])
  const current = byId.get(selected ?? '') ?? null

  return (
    <div className="flex gap-5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold">
            {sorting ? 'To sort' : 'Transactions'} <span className="text-base font-semibold text-stone-500">{sorting ? `${shown.length} left` : `${shown.length} · ${money(sum(shown))}`}</span>
          </h1>
          <div className="flex flex-wrap gap-2">
            <input aria-label="Search" placeholder="🔍 Search" value={f.search ?? ''} onChange={(e) => setF({ ...f, search: e.target.value })} className={`${field} w-48 py-1.5`} />
            <select aria-label="Month" value={f.month ?? ''} onChange={(e) => setF({ ...f, month: e.target.value || undefined })} className={`${field} w-auto py-1.5`}>
              <option value="">All months</option>
              {years.map((y) => (
                <optgroup key={y} label={y}>
                  <option value={y}>All of {y}</option>
                  {months
                    .filter((m) => m.startsWith(y))
                    .map((m) => (
                      <option key={m} value={m}>
                        {monthName(m)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            {!sorting && (
              <select aria-label="Category" value={f.category ?? ''} onChange={(e) => setF({ ...f, category: e.target.value || undefined })} className={`${field} w-auto py-1.5`}>
                <option value="">All categories</option>
                <option value="?">❓ Not sorted yet</option>
                {CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            )}
            <select aria-label="Account" value={f.account ?? ''} onChange={(e) => setF({ ...f, account: e.target.value || undefined })} className={`${field} w-auto py-1.5`}>
              <option value="">All accounts</option>
              {accounts.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>
        {(f.tag || (f.scope && f.scope !== 'both')) && (
          <p className="mt-2 text-sm">
            {f.tag && <Pill tone="violet">#{f.tag}</Pill>} {f.scope === 'personal' && <Pill tone="amber">🔒 Personal only</Pill>} {f.scope === 'family' && <Pill>👪 Family only</Pill>}{' '}
            <button type="button" className="font-semibold text-brand-700 underline" onClick={() => setF({ ...f, tag: undefined, scope: undefined })}>
              show all
            </button>
          </p>
        )}
        {sorting && <p className="mt-1 mb-2 text-sm text-stone-500">Nothing known about these yet. Fix one and tick “always” so it's never asked again.</p>}

        <div className="mt-3 rounded-2xl bg-white px-2 shadow-soft ring-1 ring-stone-900/5">
          <table className="w-full text-sm" aria-label={sorting ? 'To sort' : 'Transactions'}>
            <thead>
              <tr className="text-left text-[11px] tracking-wider text-stone-500 uppercase">
                <th className="px-2 py-2" aria-sort={order.by === 'date' ? (order.down ? 'descending' : 'ascending') : 'none'}>
                  <button type="button" className="whitespace-nowrap uppercase" onClick={() => setOrder({ by: 'date', down: order.by === 'date' ? !order.down : true })}>
                    Date {order.by === 'date' ? (order.down ? '↓' : '↑') : ''}
                  </button>
                </th>
                <th className="px-2">What</th>
                <th className="px-2">Card</th>
                <th className="px-2">Category</th>
                <th className="px-2 text-right" aria-sort={order.by === 'amount' ? (order.down ? 'descending' : 'ascending') : 'none'}>
                  <button type="button" className="whitespace-nowrap uppercase" onClick={() => setOrder({ by: 'amount', down: order.by === 'amount' ? !order.down : true })}>
                    Amount {order.by === 'amount' ? (order.down ? '↓' : '↑') : '↕'}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, limit).map((r) => (
                <tr key={r.id} onClick={() => setSelected(r.id)} aria-selected={selected === r.id} className={`cursor-pointer border-t border-stone-100 ${selected === r.id ? 'bg-brand-50' : 'hover:bg-stone-50'}`}>
                  <td className="px-2 py-2 whitespace-nowrap text-stone-600">{dayName(r.date)}</td>
                  <td className="px-2 py-2">
                    <button type="button" className="text-left" aria-label={`Fix ${r.store} ${dayName(r.date)} ${money(r.amount)}`}>
                      <b>{r.store}</b> {r.via && <Pill>via {r.via}</Pill>} {r.personal && <Pill tone="amber">🔒 Personal</Pill>} {r.tags.map((t) => <Pill key={t} tone="violet">#{t}</Pill>)}
                      {(r.memo || r.note) && <span className="block text-[13px] text-stone-600">📝 {[r.memo, r.note].filter(Boolean).join(' · ')}</span>}
                      {r.fix?.splits?.length ? (
                        <span className="block text-[12px] text-stone-600">
                          ✂️ {r.fix.splits.map((x) => `${x.item || x.category} · ${x.category} · ${money(x.amount)}`).join('  |  ')}
                        </span>
                      ) : null}
                      {r.credit?.for && byId.get(r.credit.for) && (
                        <span className="block text-[12px] text-emerald-800">
                          ↩ back for {byId.get(r.credit.for)!.store} {dayName(byId.get(r.credit.for)!.date)} {money(byId.get(r.credit.for)!.amount)}
                          {r.credit.guessed && ' (guessed)'}
                        </span>
                      )}
                      <span className="block font-mono text-[11px] text-stone-400">{r.raw}</span>
                    </button>
                  </td>
                  <td className="px-2">
                    <Pill>{r.account}</Pill>
                  </td>
                  <td className="px-2 whitespace-nowrap">
                    {r.category ? (
                      <span className="rounded-lg border border-stone-200 px-2 py-0.5 font-bold">
                        {iconOf(r.category)} {r.category}
                      </span>
                    ) : (
                      <span className="rounded-lg border border-amber-400 bg-amber-50 px-2 py-0.5 font-bold text-amber-800">{r.ask ? `? what was it` : '? pick'}</span>
                    )}
                    {HOW[r.how] && <span className="block text-[11px] text-stone-400">{HOW[r.how]}</span>}
                  </td>
                  <td className={`px-2 text-right font-bold whitespace-nowrap ${r.amount < 0 ? 'text-emerald-700' : ''}`}>{money(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <p className="p-4 text-sm text-stone-500">{sorting ? '🎉 Everything is sorted.' : 'Nothing matches.'}</p>}
          {shown.length > limit && (
            <button type="button" className="w-full p-3 text-sm font-bold text-brand-700" onClick={() => setLimit(limit + 300)}>
              Show more ({shown.length - limit} left)
            </button>
          )}
        </div>
      </div>
      {current && (
        <div className="w-[340px] shrink-0">
          <div className="sticky top-6">
            <FixPanel
              key={current.id}
              row={current}
              onClose={() => setSelected(null)}
              onSaved={() => {
                if (!sorting) return
                const next = shown.find((r) => r.id !== current.id)
                setSelected(next?.id ?? null)
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
