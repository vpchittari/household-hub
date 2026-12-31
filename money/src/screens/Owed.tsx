import { useState } from 'react'
import { people, returns, type Debt, type PendingReturn } from '../../../src/core/money/owed'
import type { Go } from '../App'
import { useMoney } from '../data'
import { Card, dayName, field, ghostButton, money, Pill } from '../ui'

const STATE = { pending: ['not paid', 'amber'], partly: ['partly paid', 'violet'], paid: ['✓ paid', 'teal'] } as const

/**
 * Who owes you what. Mark a purchase "Someone owes me for this" and money
 * they send back "Paid back" (both when fixing a transaction); this adds it up.
 */
export function OwedScreen({ go }: { go: Go }) {
  const { rows, setFix } = useMoney()
  const everyone = people(rows)
  const [showPaid, setShowPaid] = useState(false)
  const total = everyone.reduce((n, p) => n + p.left, 0)
  const back = returns(rows)
  const backLeft = back.reduce((n, r) => n + r.left, 0)
  // Money back that isn't on the card (a gift card, store credit, cash): noted on the purchase.
  const noteRefund = async (r: PendingReturn, amount: number, note: string) => {
    const ret = r.row.fix?.returning ?? {}
    await setFix([r.row.id], { ...r.row.fix, returning: { ...ret, refunded: [...(ret.refunded ?? []), { date: new Date().toLocaleDateString('en-CA'), amount, note }] } })
  }
  const unnoteRefund = async (r: PendingReturn, i: number) => {
    const ret = r.row.fix!.returning!
    await setFix([r.row.id], { ...r.row.fix, returning: { ...ret, refunded: (ret.refunded ?? []).filter((_, j) => j !== i) } })
  }

  // Paid outside the cards (cash, or to someone else): noted on the purchase.
  const notePaid = async (d: Debt, amount: number, note: string) => {
    const o = d.row.fix!.owed!
    await setFix([d.row.id], { ...d.row.fix, owed: { ...o, paid: [...(o.paid ?? []), { date: new Date().toLocaleDateString('en-CA'), amount, note }] } })
  }
  const unnote = async (d: Debt, i: number) => {
    const o = d.row.fix!.owed!
    await setFix([d.row.id], { ...d.row.fix, owed: { ...o, paid: (o.paid ?? []).filter((_, j) => j !== i) } })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">
          🤝 Owed to me <span className="text-base font-semibold text-stone-500">{money(total)} still owed{backLeft > 0 ? ` · ${money(backLeft)} in returns` : ''}</span>
        </h1>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showPaid} onChange={(e) => setShowPaid(e.target.checked)} className="size-4 accent-brand-700" /> Show what's paid
        </label>
      </div>
      {back.some((r) => showPaid || r.left > 0) && (
        <section aria-label="Returns" className="rounded-2xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-extrabold">↩️ Returns</h2>
            <p className="text-sm">
              <b className="text-lg">{money(backLeft)}</b> <span className="text-stone-500">not refunded yet</span>
            </p>
          </div>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] tracking-wider text-stone-500 uppercase">
                <th className="py-1">Going back</th>
                <th className="text-right">Amount</th>
                <th className="pl-4">Refunded</th>
                <th className="text-right">Left</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {back
                .filter((r) => showPaid || r.left > 0)
                .map((r) => (
                  <tr key={r.row.id} className="border-t border-stone-100 align-top">
                    <td className="py-2">
                      <button type="button" className="text-left" onClick={() => go('transactions', { month: r.row.date.slice(0, 7), search: r.row.raw })}>
                        {dayName(r.row.date)} · <b>{r.items.join(', ')}</b>
                        <span className="block text-xs text-stone-500">
                          {r.row.store} · {r.row.account}
                        </span>
                      </button>
                    </td>
                    <td className="py-2 text-right">{money(r.amount)}</td>
                    <td className="py-2 pl-4 text-xs text-stone-600">
                      {r.refunds.length === 0 && '–'}
                      {r.refunds.map((x, i) => (
                        <span key={i} className="block">
                          {dayName(x.date)} · {money(x.amount)} <span className="text-stone-400">({x.how})</span>
                          {!x.from && (
                            <button type="button" aria-label={`Remove refund ${dayName(x.date)}`} className="ml-1 text-stone-400" onClick={() => unnoteRefund(r, r.refunds.filter((y) => !y.from).indexOf(x))}>
                              ✕
                            </button>
                          )}
                        </span>
                      ))}
                    </td>
                    <td className="py-2 text-right font-bold">{money(r.left)}</td>
                    <td className="py-2 pl-3 text-right whitespace-nowrap">
                      <Pill tone={STATE[r.state][1]}>{r.state === 'paid' ? '✓ refunded' : r.state === 'partly' ? 'partly refunded' : 'waiting'}</Pill>
                      {r.left > 0 && <PaidOutside label="Mark refunded" left={r.left} defaultNote="store credit" onSave={(amount, note) => noteRefund(r, amount, note)} />}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-stone-500">A refund on the card is matched by itself. Refunded another way (gift card, store credit)? Use Mark refunded.</p>
        </section>
      )}
      {everyone.length === 0 && back.length === 0 && (
        <Card>
          Nothing yet. When you pay for someone, open the purchase and tick <b>🤝 Someone owes me for this</b>. When they pay you back (a Zelle or Venmo in), pick <b>💵 Paid back</b> and who sent it.
        </Card>
      )}
      {everyone
        .filter((p) => showPaid || p.left > 0 || p.unapplied > 0)
        .map((p) => (
          <section key={p.who} aria-label={p.who} className="rounded-2xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-extrabold">{p.who}</h2>
              <p className="text-sm">
                owes you <b className="text-lg">{money(p.left)}</b> <span className="text-stone-500">· {money(p.owed)} in all, {money(p.paid)} paid</span>
              </p>
            </div>
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] tracking-wider text-stone-500 uppercase">
                  <th className="py-1">For</th>
                  <th className="text-right">Owed</th>
                  <th className="pl-4">Paid</th>
                  <th className="text-right">Left</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {p.debts
                  .filter((d) => showPaid || d.left > 0)
                  .map((d) => (
                    <tr key={d.row.id} className="border-t border-stone-100 align-top">
                      <td className="py-2">
                        <button type="button" className="text-left" onClick={() => go('transactions', { month: d.row.date.slice(0, 7), search: d.row.raw })}>
                          {dayName(d.row.date)} · <b>{d.row.note || d.row.store}</b>
                          {d.row.note && <span className="block text-xs text-stone-500">{d.row.store}</span>}
                        </button>
                      </td>
                      <td className="py-2 text-right">{money(d.owed)}</td>
                      <td className="py-2 pl-4 text-xs text-stone-600">
                        {d.payments.length === 0 && '–'}
                        {d.payments.map((x, i) => (
                          <span key={i} className="block">
                            {dayName(x.date)} · {money(x.amount)} <span className="text-stone-400">({x.how})</span>
                            {!x.from && (
                              <button type="button" aria-label={`Remove payment ${dayName(x.date)}`} className="ml-1 text-stone-400" onClick={() => unnote(d, d.payments.filter((y) => !y.from).indexOf(x))}>
                                ✕
                              </button>
                            )}
                          </span>
                        ))}
                      </td>
                      <td className="py-2 text-right font-bold">{money(d.left)}</td>
                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        <Pill tone={STATE[d.state][1]}>{STATE[d.state][0]}</Pill>
                        {d.left > 0 && <PaidOutside left={d.left} onSave={(amount, note) => notePaid(d, amount, note)} />}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {p.paybacks.length > 0 && (
              <div className="mt-3 border-t border-stone-100 pt-2 text-xs text-stone-600">
                <p className="mb-1 font-extrabold tracking-wider text-stone-500 uppercase">Paid back</p>
                {p.paybacks.map((r) => (
                  <p key={r.id}>
                    {dayName(r.date)} · {r.store} · <b>{money(-r.amount)}</b>
                    {' → '}
                    {(r.fix?.repays?.items ?? [])
                      .map((i) => {
                        const d = p.debts.find((x) => x.row.id === i.for)
                        return d ? `${d.row.note || d.row.store} ${money(i.amount)}` : null
                      })
                      .filter(Boolean)
                      .join(', ') || 'not put towards anything'}
                  </p>
                ))}
                {p.unapplied > 0 && <p className="mt-1 font-bold text-amber-800">{money(p.unapplied)} they sent isn't put towards anything yet: open that payment to split it.</p>}
              </div>
            )}
          </section>
        ))}
    </div>
  )
}

/** "Mark paid": money they gave back outside the cards, like cash. */
function PaidOutside({ left, onSave, label = 'Mark paid', defaultNote = 'cash' }: { left: number; onSave: (amount: number, note: string) => void; label?: string; defaultNote?: string }) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState(String(left))
  const [note, setNote] = useState(defaultNote)
  if (!open)
    return (
      <button type="button" className="ml-2 text-xs font-bold text-brand-700 underline" onClick={() => setOpen(true)}>
        {label}
      </button>
    )
  return (
    <span className="mt-1 flex items-center justify-end gap-1">
      <input aria-label="Amount paid" inputMode="decimal" className={`${field} w-20 px-2 py-1 text-right text-xs`} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
      <input aria-label="How they paid" className={`${field} w-24 px-2 py-1 text-xs`} value={note} onChange={(e) => setNote(e.target.value)} />
      <button
        type="button"
        className={ghostButton}
        disabled={!(Number(amount) > 0)}
        onClick={() => {
          onSave(Math.round(Math.min(Number(amount), left) * 100) / 100, note.trim())
          setOpen(false)
        }}
      >
        Save
      </button>
    </span>
  )
}
