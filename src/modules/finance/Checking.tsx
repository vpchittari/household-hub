import { useState } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { cardsDue, dueThisMonth, estimateChecking, nextPayDay, type CardDue } from '../../core/finance/finance'
import { dollars, parseAmount, useFinance, useFinanceChange } from '../../core/finance/hooks'
import { supabase } from '../../lib/supabase'
import type { FinanceBill, FinancePay, Member } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { MoneyField } from '../../ui/MoneyField'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { donePill, Header, pillButton, Section, shortDate, today } from './bits'
import { PayCardSheet } from './Cards'

type Open = { kind: 'balance' } | { kind: 'pay'; member: Member; pay: FinancePay | null } | { kind: 'bill'; bill: FinanceBill | null } | { kind: 'move'; sign: 1 | -1 } | { kind: 'card'; d: CardDue } | null

/**
 * Joint checking, estimated: the balance you set, plus everyone's pay since
 * then, plus or minus one-off amounts, less what's marked paid from it.
 */
export function CheckingScreen() {
  const { household } = useHousehold()
  const finance = useFinance(household.id)
  const adults = (useHouseholdMembers(household.id).data ?? []).filter((m) => m.role === 'adult')
  const [open, setOpen] = useState<Open>(null)
  const markBill = useFinanceChange(household.id, ({ bill, month }: { bill: FinanceBill; month: string }) =>
    supabase.from('finance_paid').upsert({ household_id: household.id, kind: 'bill', ref_id: bill.id, month, amount: bill.amount, from_joint: bill.amount, paid_on: today() }, { onConflict: 'household_id,kind,ref_id,month' }),
  )
  const unmark = useFinanceChange(household.id, (id: string) => supabase.from('finance_paid').delete().eq('id', id))
  if (!finance.data) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const f = finance.data
  const day = today()
  const est = estimateChecking(f.checking, f.pay, f.moves, f.paid, day)
  const cards = cardsDue(f.cards, f.statements, f.paid, day).filter((c) => c.statement && Number(c.statement.family) > 0)

  return (
    <>
      <Header
        title="🏦 Joint checking"
        right={
          <button type="button" className={pillButton} onClick={() => setOpen({ kind: 'balance' })}>
            ✎ Set balance
          </button>
        }
      />
      <Card>
        <p className="text-xs font-extrabold tracking-wider text-stone-500">ESTIMATED TODAY</p>
        {est ? (
          <>
            <p className="text-[32px] font-extrabold" aria-label="Estimated balance">
              {dollars(est.balance)}
            </p>
            <p className="text-xs text-stone-500">
              You set it to {dollars(f.checking!.balance)} on {shortDate(f.checking!.balance_on)}
              {est.pay[0] && ` · last pay ${shortDate(est.pay[0].date)}`}
            </p>
          </>
        ) : (
          <p className="mt-1 text-stone-600">
            Tap <b>Set balance</b> and type what’s in joint checking today. From then on it’s worked out from your pay and what you mark paid.
          </p>
        )}
      </Card>

      <Section title="Pay coming in" />
      <Card className="py-1">
        <ul className="divide-y divide-stone-100">
          {adults.map((m) => {
            const pay = f.pay.find((p) => p.member_id === m.id) ?? null
            return (
              <li key={m.id} className="flex items-center gap-3 py-2.5">
                <MemberAvatar member={m} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{m.display_name}</p>
                  <p className="text-xs text-stone-500">{pay ? `${dollars(pay.amount)} every ${pay.every_days === 7 ? 'week' : 'other week'} · next ${shortDate(nextPayDay(pay, day), true)}` : 'Not set up'}</p>
                </div>
                <button type="button" className={pillButton} onClick={() => setOpen({ kind: 'pay', member: m, pay })} aria-label={`${pay ? 'Edit' : 'Set'} ${m.display_name}'s pay`}>
                  {pay ? 'Edit' : 'Set'}
                </button>
              </li>
            )
          })}
        </ul>
      </Card>

      <Section title={`Paid from here · ${new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'long' })}`} />
      <Card className="py-1">
        <ul className="divide-y divide-stone-100" aria-label="Paid from joint checking">
          {f.bills.map((bill) => {
            const d = dueThisMonth('bill', bill.id, bill.due_day, f.paid, day)
            return (
              <li key={bill.id} className="flex items-center gap-3 py-2.5">
                <span className="text-xl">{bill.emoji || '🧾'}</span>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen({ kind: 'bill', bill })}>
                  <p className="font-bold">{bill.name}</p>
                  <p className="text-xs text-stone-500">
                    {dollars(bill.amount)} · due the {ordinal(bill.due_day)}
                  </p>
                </button>
                {d.paid ? (
                  <button type="button" className={donePill} onClick={() => unmark.mutate(d.paid!.id)} aria-label={`${bill.name} paid, undo`}>
                    ✓ Paid {shortDate(d.paid.paid_on)}
                  </button>
                ) : (
                  <button type="button" className={pillButton} onClick={() => markBill.mutate({ bill, month: d.month })} aria-label={`Mark ${bill.name} paid`}>
                    Mark paid
                  </button>
                )}
              </li>
            )
          })}
          {cards.map((c) => (
            <li key={c.card.id} className="flex items-center gap-3 py-2.5">
              <span className="text-xl">💳</span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{c.card.name} · joint part</p>
                <p className="text-xs text-stone-500">
                  {dollars(c.statement!.family)} · due {shortDate(c.due)}
                </p>
              </div>
              {c.paid ? (
                <span className={donePill}>✓ Paid {shortDate(c.paid.paid_on)}</span>
              ) : (
                <button type="button" className={pillButton} onClick={() => setOpen({ kind: 'card', d: c })} aria-label={`Mark ${c.card.name} paid`}>
                  Mark paid
                </button>
              )}
            </li>
          ))}
          {est?.moves.slice(0, 8).map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2.5">
              <span className="text-xl">{Number(m.amount) > 0 ? '⬇️' : '⬆️'}</span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{m.note || (Number(m.amount) > 0 ? 'Money in' : 'Money out')}</p>
                <p className="text-xs text-stone-500">{shortDate(m.moved_on)}</p>
              </div>
              <b className="text-sm">{Number(m.amount) > 0 ? '+' : '−'}{dollars(Math.abs(Number(m.amount)), true)}</b>
            </li>
          ))}
          <li className="py-2.5">
            <button type="button" className="text-sm font-bold text-brand-700" onClick={() => setOpen({ kind: 'bill', bill: null })}>
              ＋ Add a monthly bill (rent, internet…)
            </button>
          </li>
        </ul>
      </Card>

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => setOpen({ kind: 'move', sign: 1 })}>
          ＋ Money in
        </Button>
        <Button variant="secondary" className="flex-1" onClick={() => setOpen({ kind: 'move', sign: -1 })}>
          − Money out
        </Button>
      </div>
      <p className="mx-1 text-xs text-stone-500">“Mark paid” takes it off the estimate, once a month. Savings jars are joint savings, so they don’t change this.</p>

      {open?.kind === 'balance' && <BalanceSheet onClose={() => setOpen(null)} />}
      {open?.kind === 'pay' && <PaySheet member={open.member} pay={open.pay} onClose={() => setOpen(null)} />}
      {open?.kind === 'bill' && <BillSheet bill={open.bill} onClose={() => setOpen(null)} />}
      {open?.kind === 'move' && <MoveSheet sign={open.sign} onClose={() => setOpen(null)} />}
      {open?.kind === 'card' && <PayCardSheet d={open.d} onClose={() => setOpen(null)} />}
    </>
  )
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

function BalanceSheet({ onClose }: { onClose: () => void }) {
  const { household } = useHousehold()
  const [text, setText] = useState('')
  const [on, setOn] = useState(today())
  const amount = parseAmount(text)
  const save = useFinanceChange(household.id, () => supabase.from('finance_checking').upsert({ household_id: household.id, balance: amount!, balance_on: on, updated_at: new Date().toISOString() }))
  return (
    <Sheet title="What’s in joint checking?" onClose={onClose}>
      <p className="text-sm text-stone-600">Look at the bank and type the balance. Pay and payments from after this day are added on.</p>
      <MoneyField label="Balance" value={text} onChange={setText} invalid={Number.isNaN(amount)} />
      <TextField label="On" type="date" value={on} onChange={(e) => setOn(e.target.value)} />
      <ErrorText error={save.error} />
      <Button className="w-full" busy={save.isPending} disabled={amount === null || Number.isNaN(amount)} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
        Save balance
      </Button>
    </Sheet>
  )
}

function PaySheet({ member, pay, onClose }: { member: Member; pay: FinancePay | null; onClose: () => void }) {
  const { household } = useHousehold()
  const [text, setText] = useState(pay ? String(pay.amount) : '')
  const [every, setEvery] = useState<7 | 14>(pay?.every_days ?? 14)
  const [on, setOn] = useState(pay?.pay_on ?? today())
  const amount = parseAmount(text)
  const save = useFinanceChange(household.id, () =>
    supabase.from('finance_pay').upsert({ household_id: household.id, member_id: member.id, amount: amount!, every_days: every, pay_on: on }, { onConflict: 'household_id,member_id' }),
  )
  const remove = useFinanceChange(household.id, () => supabase.from('finance_pay').delete().eq('id', pay!.id))
  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm font-bold ${on ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-200 bg-white text-stone-600'}`
  return (
    <Sheet title={`${member.display_name}’s pay into joint checking`} onClose={onClose}>
      <MoneyField label="Each time" value={text} onChange={setText} invalid={Number.isNaN(amount)} />
      <div role="group" aria-label="How often" className="flex gap-1.5">
        <button type="button" className={chip(every === 7)} onClick={() => setEvery(7)}>
          Every week
        </button>
        <button type="button" className={chip(every === 14)} onClick={() => setEvery(14)}>
          Every other week
        </button>
      </div>
      <TextField label="A pay day (any one)" type="date" value={on} onChange={(e) => setOn(e.target.value)} />
      <ErrorText error={save.error ?? remove.error} />
      <Button className="w-full" busy={save.isPending} disabled={!amount} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
        Save
      </Button>
      {pay && (
        <Button variant="ghost" className="w-full text-rose-700" onClick={() => remove.mutate(undefined, { onSuccess: onClose })}>
          Stop counting this pay
        </Button>
      )}
    </Sheet>
  )
}

function BillSheet({ bill, onClose }: { bill: FinanceBill | null; onClose: () => void }) {
  const { household } = useHousehold()
  const [name, setName] = useState(bill?.name ?? '')
  const [emoji, setEmoji] = useState(bill?.emoji ?? '🧾')
  const [text, setText] = useState(bill ? String(bill.amount) : '')
  const [dueDay, setDueDay] = useState(String(bill?.due_day ?? '1'))
  const amount = parseAmount(text)
  const row = { household_id: household.id, name: name.trim(), emoji, amount: amount!, due_day: Number(dueDay) }
  const save = useFinanceChange(household.id, () => (bill ? supabase.from('finance_bills').update(row).eq('id', bill.id) : supabase.from('finance_bills').insert(row)))
  const remove = useFinanceChange(household.id, () => supabase.from('finance_bills').delete().eq('id', bill!.id))
  return (
    <Sheet title={bill ? bill.name : 'Add a monthly bill'} onClose={onClose}>
      <div className="flex gap-2">
        <TextField label="Icon" className="w-20" value={emoji} onChange={(e) => setEmoji(e.target.value.slice(0, 4))} />
        <TextField label="Name" className="flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rent" />
      </div>
      <MoneyField label="Each month" value={text} onChange={setText} invalid={Number.isNaN(amount)} />
      <TextField label="Due on day" inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value.replace(/\D/g, '').slice(0, 2))} />
      <ErrorText error={save.error ?? remove.error} />
      <Button className="w-full" busy={save.isPending} disabled={!name.trim() || !amount || !(Number(dueDay) >= 1 && Number(dueDay) <= 31)} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
        Save
      </Button>
      {bill && (
        <Button variant="ghost" className="w-full text-rose-700" onClick={() => remove.mutate(undefined, { onSuccess: onClose })}>
          Remove this bill
        </Button>
      )}
    </Sheet>
  )
}

function MoveSheet({ sign, onClose }: { sign: 1 | -1; onClose: () => void }) {
  const { household } = useHousehold()
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [on, setOn] = useState(today())
  const amount = parseAmount(text)
  const save = useFinanceChange(household.id, () => supabase.from('finance_moves').insert({ household_id: household.id, account: 'checking', amount: sign * amount!, note: note.trim() || null, moved_on: on }))
  return (
    <Sheet title={sign > 0 ? 'Money into joint checking' : 'Money out of joint checking'} onClose={onClose}>
      <MoneyField label="How much" value={text} onChange={setText} invalid={Number.isNaN(amount)} />
      <TextField label="What for (optional)" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder={sign > 0 ? 'Tax refund' : 'Car repair'} />
      <TextField label="On" type="date" value={on} onChange={(e) => setOn(e.target.value)} />
      <ErrorText error={save.error} />
      <Button className="w-full" busy={save.isPending} disabled={!amount} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
        {sign > 0 ? 'Add money in' : 'Take money out'}
      </Button>
    </Sheet>
  )
}
