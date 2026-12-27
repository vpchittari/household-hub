import { useState } from 'react'
import { iconOf } from '../../../src/core/money/categories'
import { familyTotals, monthOf, monthsIn } from '../../../src/core/money/sort'
import { supabase } from '../../../src/lib/supabase'
import type { Go } from '../App'
import { useMoney } from '../data'
import { button, Card, ghostButton, money, monthName, Pill } from '../ui'

const sameTotals = (a: Record<string, number>, b: Record<string, number>) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 0.005)
}

/**
 * Upload family totals per category to the Household Hub, one month at a time
 * or every month that's new or changed. Uploading a month again replaces it.
 */
export function UploadScreen({ go }: { go: Go }) {
  const { parts: rows, me, members, uploads, refreshUploads } = useMoney()
  const months = monthsIn(rows)
  const [open, setOpen] = useState<string | null>(months[0] ?? null)
  const [busy, setBusy] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const mine = (m: string) => Object.fromEntries(uploads.filter((u) => u.member_id === me.id && u.month === `${m}-01`).map((u) => [u.category, Number(u.amount)]))
  const info = months.map((m) => {
    const totals = familyTotals(rows, m)
    const server = mine(m)
    const uploadedAt = uploads.find((u) => u.member_id === me.id && u.month === `${m}-01`)?.uploaded_at ?? null
    const state = !uploadedAt ? 'new' : sameTotals(totals, server) ? 'done' : 'changed'
    const unsorted = rows.filter((r) => monthOf(r.date) === m && r.category === null)
    return { month: m, totals, total: Object.values(totals).reduce((n, v) => n + v, 0), state, uploadedAt, unsorted }
  })
  const todo = info.filter((i) => i.state !== 'done')
  const others = members.filter((m) => m.id !== me.id)

  const upload = async (list: typeof info) => {
    setProblem(null)
    try {
      for (const i of list) {
        setBusy(i.month)
        const { error } = await supabase.rpc('replace_budget_month', { p_member: me.id, p_month: `${i.month}-01`, p_totals: i.totals })
        if (error) throw error
      }
      await refreshUploads()
    } catch (e) {
      setProblem((e as { message?: string }).message ?? String(e))
    } finally {
      setBusy(null)
    }
  }

  const date = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

  return (
    <div className="grid grid-cols-[1.3fr_1fr] items-start gap-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">⬆️ Upload to Household Hub</h1>
          {todo.length > 0 && (
            <button type="button" className={button} disabled={!!busy} onClick={() => upload(todo)}>
              {busy ? `Uploading ${monthName(busy, true)}…` : `Upload ${todo.length === months.length ? 'all' : ''} ${todo.length} month${todo.length === 1 ? '' : 's'}`}
            </button>
          )}
        </div>
        {problem && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">⚠️ {problem}</p>}
        {months.length === 0 && (
          <Card>
            Nothing to upload yet.{' '}
            <button type="button" className="font-bold text-brand-700 underline" onClick={() => go('import')}>
              Import statements
            </button>
            .
          </Card>
        )}
        <ul className="space-y-2" aria-label="Months">
          {info.map((i) => (
            <li key={i.month} className="rounded-2xl bg-white shadow-soft ring-1 ring-stone-900/5">
              <div className="flex items-center gap-3 px-4 py-3">
                <button type="button" className="flex flex-1 items-center gap-3 text-left" aria-expanded={open === i.month} onClick={() => setOpen(open === i.month ? null : i.month)}>
                  <b className="w-36">{monthName(i.month)}</b>
                  <b>{money(i.total)}</b>
                  {i.state === 'done' && <Pill tone="teal">✓ uploaded {date(i.uploadedAt!)}</Pill>}
                  {i.state === 'changed' && <Pill tone="amber">changed since {date(i.uploadedAt!)}</Pill>}
                  {i.state === 'new' && <Pill>not uploaded</Pill>}
                  {i.unsorted.length > 0 && <span className="text-xs text-amber-800">{i.unsorted.length} not sorted</span>}
                </button>
                {i.state !== 'done' && (
                  <button type="button" className={ghostButton} disabled={!!busy} onClick={() => upload([i])} aria-label={`Upload ${monthName(i.month)}`}>
                    {busy === i.month ? 'Uploading…' : i.state === 'changed' ? 'Upload again' : 'Upload'}
                  </button>
                )}
              </div>
              {open === i.month && (
                <div className="border-t border-stone-100 px-4 pt-2 pb-3">
                  <ul className="text-sm" aria-label={`${monthName(i.month)} totals`}>
                    {Object.entries(i.totals)
                      .sort((a, b) => b[1] - a[1])
                      .map(([c, v]) => (
                        <li key={c} className="flex justify-between border-b border-stone-50 py-1">
                          <span>
                            {iconOf(c)} {c}
                          </span>
                          <b>{money(v)}</b>
                        </li>
                      ))}
                  </ul>
                  {i.unsorted.length > 0 && (
                    <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                      {i.unsorted.length === 1 ? '1 transaction isn’t' : `${i.unsorted.length} transactions aren’t`} sorted yet ({money(i.unsorted.reduce((n, r) => n + r.amount, 0))}). They count as <b>Other</b> for now; sort them and upload again to replace it.{' '}
                      <button type="button" className="font-bold underline" onClick={() => go('sort')}>
                        Sort them
                      </button>
                    </p>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-4 pt-12">
        <Card title="Only these totals are sent">
          <p className="text-sm leading-relaxed">
            ✓ One amount per category for each month, marked as yours.
            <br />
            🔒 Stays on this Mac: every transaction, store names, notes, <b>personal</b> spending, <b>tags</b> and income.
            <br />
            👥 {others.length ? `${others.map((o) => o.display_name).join(' and ')} upload${others.length === 1 ? 's' : ''} their own cards; the Household Hub adds them up.` : 'Anyone else in the household uploads their own cards.'}
          </p>
        </Card>
        {others.length > 0 && (
          <Card title="Everyone's uploads">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] tracking-wider text-stone-500 uppercase">
                  <th className="py-1">Month</th>
                  {[me, ...others].map((m) => (
                    <th key={m.id}>{m.display_name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...new Set(uploads.map((u) => u.month.slice(0, 7)))]
                  .sort()
                  .reverse()
                  .slice(0, 12)
                  .map((m) => (
                    <tr key={m} className="border-t border-stone-100">
                      <td className="py-1.5">{monthName(m, true)}</td>
                      {[me, ...others].map((p) => {
                        const u = uploads.find((x) => x.member_id === p.id && x.month.startsWith(m))
                        return <td key={p.id}>{u ? `✓ ${date(u.uploaded_at)}` : '–'}</td>
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </div>
  )
}
