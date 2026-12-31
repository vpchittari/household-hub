import { useMemo, useState } from 'react'
import { CATEGORIES, iconOf } from '../../../src/core/money/categories'
import { isSpend, monthsIn, partsOf, returnOf, sum, totalsBy, type Sorted } from '../../../src/core/money/sort'
import { useMoney } from '../data'
import { dayName, field, money, monthName, Pill } from '../ui'
import { FixPanel } from './FixPanel'

export type TxFilter = { month?: string; from?: string; to?: string; category?: string; tag?: string; store?: string; scope?: 'family' | 'personal' | 'both'; account?: string; search?: string }

const HOW: Partial<Record<Sorted['how'], string>> = { app: 'guessed from the app', chase: "Chase's guess", bank: 'bank rule', rule: 'built-in rule', credit: 'money back', venmo: 'counted on the bank' }

/** Every transaction, or (sorting) only the ones still to sort. Click one to fix it. */
export function Transactions({ initial, sorting = false }: { initial: TxFilter; sorting?: boolean }) {
  const { rows } = useMoney()
  const [f, setF] = useState<TxFilter>(initial)
  const [selected, setSelected] = useState<string | null>(null)
  const [limit, setLimit] = useState(200)
  const months = monthsIn(rows)
  const years = [...new Set(months.map((m) => m.slice(0, 4)))]
  const accounts = [...new Set(rows.map((r) => r.account))].sort()
  const tagList = [...new Set(rows.flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b))
  const storeList = useMemo(() => totalsBy(rows, (r) => r.store).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)).map((x) => x.key), [rows])

  const [order, setOrder] = useState<{ by: 'date' | 'amount'; down: boolean }>({ by: 'date', down: true })
  const shown = useMemo(() => {
    const q = f.search?.trim().toLowerCase()
    const list = rows.filter(
      (r) =>
        (!sorting || r.category === null) &&
        (!f.month || r.date.startsWith(f.month)) &&
        (!f.from || r.date >= f.from) &&
        (!f.to || r.date <= f.to) &&
        (!f.category || (f.category === '?' ? r.category === null : r.category === f.category || !!r.fix?.splits?.some((x) => x.category === f.category))) &&
        (!f.tag || r.tags.includes(f.tag)) &&
        (!f.scope || f.scope === 'both' || (f.scope === 'personal') === r.personal) &&
        (!f.account || r.account === f.account) &&
        (!f.store || r.store === f.store) &&
        (!q || [r.raw, r.store, r.memo, r.note, r.via ?? '', ...r.tags].some((s) => s.toLowerCase().includes(q))),
    )
    const by = order.by === 'amount' ? (a: Sorted, b: Sorted) => a.amount - b.amount : (a: Sorted, b: Sorted) => a.date.localeCompare(b.date)
    return list.sort((a, b) => (order.down ? -1 : 1) * by(a, b) || b.date.localeCompare(a.date))
  }, [rows, f, sorting, order])
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows])
  // What to pay from where: family spending from the joint account, personal from your own.
  const pay = useMemo(() => {
    // Money in that isn't sorted yet (a Zelle, a refund) doesn't lower what you pay.
    const spend = partsOf(shown).filter((r) => isSpend(r) && !(r.category === null && r.amount < 0))
    return { family: sum(spend.filter((r) => !r.personal)), personal: sum(spend.filter((r) => r.personal)), owed: sum(partsOf(shown).filter((r) => r.category === 'Owed to me')) }
  }, [shown])
  const filtered = !!(f.month || f.from || f.to || f.category || f.tag || f.store || (f.scope && f.scope !== 'both') || f.account || f.search)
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
        {!sorting && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select aria-label="Show whose" value={f.scope ?? 'both'} onChange={(e) => setF({ ...f, scope: e.target.value === 'both' ? undefined : (e.target.value as TxFilter['scope']) })} className={`${field} w-auto py-1.5`}>
              <option value="both">👪🔒 Family and personal</option>
              <option value="family">👪 Family only</option>
              <option value="personal">🔒 Personal only</option>
            </select>
            <select aria-label="Show tag" value={f.tag ?? ''} onChange={(e) => setF({ ...f, tag: e.target.value || undefined })} className={`${field} w-auto py-1.5`}>
              <option value="">All tags</option>
              {tagList.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
            <select aria-label="Show store" value={f.store ?? ''} onChange={(e) => setF({ ...f, store: e.target.value || undefined })} className={`${field} w-auto max-w-56 py-1.5`}>
              <option value="">All stores</option>
              {storeList.map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
            {(f.from || f.to) && (
              <Pill tone="teal">
                {f.from ? dayName(f.from) : '…'} – {f.to ? dayName(f.to) : '…'}
              </Pill>
            )}
            {filtered && (
              <button type="button" className="text-sm font-semibold text-brand-700 underline" onClick={() => setF({})}>
                Clear filters
              </button>
            )}
          </div>
        )}
        {!sorting && (
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 rounded-xl bg-white px-3 py-2 text-sm shadow-soft ring-1 ring-stone-900/5" aria-label="Who pays">
            <span>
              👪 Family <b>{money(pay.family)}</b> <span className="text-stone-500">· from the joint account</span>
            </span>
            <span>
              🔒 Personal <b>{money(pay.personal)}</b> <span className="text-stone-500">· from your own account</span>
            </span>
            {pay.owed > 0 && (
              <span>
                🤝 Owed to you <b>{money(pay.owed)}</b>
              </span>
            )}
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
                      <b>{r.store}</b> {r.via && <Pill>via {r.via}</Pill>} {r.personal && <Pill tone="amber">🔒 Personal</Pill>} {r.fix?.owed?.who && <Pill tone="violet">🤝 {r.fix.owed.who} owes {money(Math.min(r.fix.owed.amount, r.amount))}</Pill>}{' '}
                      {r.fix?.repays?.who && <Pill tone="violet">💵 from {r.fix.repays.who}</Pill>}{' '}
                      {returnOf(r) > 0 && r.category !== 'Returns' && <Pill tone="amber">↩️ returning {money(returnOf(r))}</Pill>} {r.tags.map((t) => <Pill key={t} tone="violet">#{t}</Pill>)}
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
          <div className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto rounded-2xl">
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
