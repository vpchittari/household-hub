import { useMemo, useState } from 'react'
import { categoryOf, iconOf } from '../../../src/core/money/categories'
import { isSpend, monthOf, monthsIn, sum, totalsBy, type Sorted } from '../../../src/core/money/sort'
import type { Go } from '../App'
import { CategoryBars, MonthBars, StoreLines } from '../charts'
import { useMoney } from '../data'
import { PayCards } from './PayCards'
import { Card, money, monthName, Pill, Segmented } from '../ui'

type Scope = 'family' | 'personal' | 'both'

/** The month (or year) at a glance. */
export function Overview({ go }: { go: Go }) {
  const { parts: rows, stores, uploads, me } = useMoney()
  const months = monthsIn(rows)
  const [month, setMonth] = useState(months[0] ?? new Date().toISOString().slice(0, 7))
  const [view, setView] = useState<'month' | 'year'>('month')
  const [scope, setScope] = useState<Scope>('family')
  const year = month.slice(0, 4)

  const inPeriod = (r: Sorted) => (view === 'month' ? monthOf(r.date) === month : r.date.startsWith(year))
  const inScope = (r: Sorted) => (scope === 'both' ? true : scope === 'personal' ? r.personal : !r.personal)
  const period = rows.filter(inPeriod)
  const spend = period.filter((r) => isSpend(r) && inScope(r))
  const family = period.filter((r) => isSpend(r) && !r.personal)
  const personal = period.filter((r) => isSpend(r) && r.personal)
  const income = period.filter((r) => categoryOf(r.category)?.kind === 'income')
  const investments = period.filter((r) => r.category === 'Investment')
  const unsorted = period.filter((r) => r.category === null)

  const yearMonths = useMemo(() => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`), [year])
  const lastWithData = yearMonths.filter((m) => rows.some((r) => monthOf(r.date) === m)).at(-1) ?? `${year}-01`
  const shownMonths = yearMonths.filter((m) => m <= lastWithData)
  const bars = shownMonths.map((m) => ({ key: m, label: monthName(m, true), amount: sum(rows.filter((r) => monthOf(r.date) === m && isSpend(r) && inScope(r))) }))
  const cats = totalsBy(spend, (r) => r.category ?? 'Not sorted yet').map((c) => ({ key: c.key, icon: c.key === 'Not sorted yet' ? '❓' : iconOf(c.key), amount: c.amount }))

  const watched = stores.filter((s) => s.watch)
  const storeSeries = watched.map((s) => ({ name: s.name, values: shownMonths.map((m) => sum(rows.filter((r) => r.store === s.name && monthOf(r.date) === m && isSpend(r)))) }))
  const tags = totalsBy(
    rows.filter((r) => r.date.startsWith(year) && isSpend(r)).flatMap((r) => r.tags.map((tag) => ({ ...r, tag }))),
    (r) => r.tag,
  )

  const uploadedAt = uploads.find((u) => u.member_id === me.id && u.month === `${month}-01`)?.uploaded_at
  const prev = months[months.indexOf(month) + 1]
  const prevTotal = prev ? sum(rows.filter((r) => monthOf(r.date) === prev && isSpend(r))) : null
  const change = prevTotal ? Math.round(((sum(family) + sum(personal) - prevTotal) / prevTotal) * 100) : null

  if (rows.length === 0)
    return (
      <Card>
        <p>
          Nothing here yet.{' '}
          <button type="button" className="font-bold text-brand-700 underline" onClick={() => go('import')}>
            Import your statements
          </button>{' '}
          to start.
        </p>
      </Card>
    )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Earlier" className="px-2 text-2xl text-stone-400" disabled={view === 'year' ? !rows.some((r) => r.date < `${year}`) : months.indexOf(month) >= months.length - 1} onClick={() => setMonth(view === 'year' ? `${Number(year) - 1}-12` : months[months.indexOf(month) + 1])}>
            ‹
          </button>
          <h1 className="text-2xl font-extrabold">{view === 'month' ? monthName(month) : year}</h1>
          <button type="button" aria-label="Later" className="px-2 text-2xl text-stone-400" disabled={view === 'year' ? !rows.some((r) => r.date >= `${Number(year) + 1}`) : months.indexOf(month) <= 0} onClick={() => setMonth(view === 'year' ? `${Number(year) + 1}-01` : months[months.indexOf(month) - 1])}>
            ›
          </button>
        </div>
        <div className="flex gap-2">
          <Segmented label="Period" value={view} onChange={setView} options={[['month', 'Month'], ['year', 'Year']]} />
          <Segmented label="Whose" value={scope} onChange={setScope} options={[['family', 'Family'], ['personal', 'Personal'], ['both', 'Both']]} />
        </div>
      </div>

      <div className="grid grid-cols-5 gap-3">
        <Card>
          <p className="text-sm font-bold text-stone-600">Total spending</p>
          <p className="text-[26px] font-extrabold">{money(sum(family) + sum(personal))}</p>
          <p className="text-xs text-stone-500">
            👪 {money(sum(family))} family{unsorted.length ? ` (incl. ${money(sum(unsorted))} not sorted)` : ''}
            {view === 'month' && change !== null && ` · ${change <= 0 ? '↓' : '↑'} ${Math.abs(change)}% vs ${monthName(prev!, true)}`}
            {view === 'month' && (uploadedAt ? ` · uploaded ${new Date(uploadedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ' · not uploaded')}
          </p>
        </Card>
        <Card>
          <p className="text-sm font-bold text-stone-600">🔒 Personal spending</p>
          <p className="text-[26px] font-extrabold">{money(sum(personal))}</p>
          <p className="text-xs text-stone-500">not in the family budget · stays here</p>
        </Card>
        <Card>
          <p className="text-sm font-bold text-stone-600">💰 Income</p>
          <p className="text-[26px] font-extrabold">{money(-sum(income))}</p>
          <p className="text-xs text-stone-500">paychecks · stays here</p>
        </Card>
        <Card>
          <p className="text-sm font-bold text-stone-600">📈 Investments</p>
          <p className="text-[26px] font-extrabold">{money(sum(investments))}</p>
          <p className="text-xs text-stone-500">put in, less taken out · not spending</p>
        </Card>
        <Card>
          <p className="text-sm font-bold text-stone-600">❓ Not sorted</p>
          <p className={`text-[26px] font-extrabold ${unsorted.length ? 'text-amber-700' : 'text-stone-400'}`}>{money(sum(unsorted))}</p>
          <p className="text-xs text-stone-500">
            {unsorted.length ? (
              <button type="button" className="font-bold text-amber-800 underline" onClick={() => go('sort')}>
                {unsorted.length} to sort →
              </button>
            ) : (
              'all sorted ✓'
            )}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-[1.1fr_1fr] gap-3">
        <Card title={`${scope === 'family' ? 'Family' : scope === 'personal' ? 'Personal' : 'All'} spending by month`}>
          <MonthBars
            months={bars}
            selected={view === 'month' ? month : null}
            onPick={(m) => {
              setMonth(m)
              setView('month')
            }}
          />
        </Card>
        <Card title={`Where it went · ${view === 'month' ? monthName(month, true) : year}`}>
          <CategoryBars items={cats} onPick={(c) => go('transactions', { month: view === 'month' ? month : year, category: c === 'Not sorted yet' ? '?' : c, scope })} />
        </Card>
      </div>

      <div className="grid grid-cols-[1.1fr_1fr] gap-3">
        <Card title="Stores I'm watching" right={<span className="text-xs text-stone-500">Pick them in Stores</span>}>
          {storeSeries.length ? <StoreLines months={shownMonths.map((m) => monthName(m, true))} series={storeSeries} /> : <p className="text-sm text-stone-500">Tick “watch” on a store to follow it here.</p>}
        </Card>
        <Card title={`Tags · ${year}`}>
          {tags.length ? (
            <ul className="divide-y divide-stone-100 text-sm">
              {tags.slice(0, 8).map((t) => (
                <li key={t.key}>
                  <button type="button" onClick={() => go('transactions', { tag: t.key, month: year })} className="flex w-full items-center justify-between py-2 text-left hover:bg-stone-50">
                    <Pill tone="violet">#{t.key}</Pill>
                    <span className="flex-1 px-3 text-stone-500">
                      {t.count} {t.count === 1 ? 'thing' : 'things'}
                    </span>
                    <b>{money(t.amount)}</b>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">Add tags like #Mom or #gift to a purchase to see them here.</p>
          )}
        </Card>
      </div>

      <PayCards go={go} />
    </div>
  )
}
