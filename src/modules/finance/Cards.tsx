import { useState } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { cardsDue, type CardDue } from '../../core/finance/finance'
import { dollars, parseAmount, useFinance, useFinanceChange } from '../../core/finance/hooks'
import { supabase } from '../../lib/supabase'
import type { FinanceCard, Member } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { MoneyField } from '../../ui/MoneyField'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { donePill, dueIn, Header, pillButton, shortDate, today } from './bits'

/** Every card: whose, when it's due, this month's amount and whether it's paid. */
export function CardsScreen() {
  const { household } = useHousehold()
  const finance = useFinance(household.id)
  const members = useHouseholdMembers(household.id).data ?? []
  const [editing, setEditing] = useState<FinanceCard | 'new' | null>(null)
  const [paying, setPaying] = useState<CardDue | null>(null)
  if (!finance.data) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const due = cardsDue(finance.data.cards, finance.data.statements, finance.data.paid, today())
  // Card names the Money app has sent statements for, to suggest when adding one.
  const known = [...new Set(finance.data.statements.map((s) => s.card_name))].filter((n) => !finance.data!.cards.some((c) => c.name.toLowerCase() === n.toLowerCase()))

  return (
    <>
      <Header
        title="💳 Cards"
        right={
          <button type="button" className={pillButton} onClick={() => setEditing('new')}>
            ＋ Add a card
          </button>
        }
      />
      {due.length === 0 ? (
        <Card>
          <p className="text-stone-600">Add the cards you pay each month. Use the same name as in the Money app (like “Prime”) and its statements show up here by themselves.</p>
        </Card>
      ) : (
        <Card className="py-1">
          <ul aria-label="Cards" className="divide-y divide-stone-100">
            {due.map((d) => (
              <CardRow key={d.card.id} d={d} members={members} onPay={() => setPaying(d)} onEdit={() => setEditing(d.card)} />
            ))}
          </ul>
        </Card>
      )}
      {editing && <CardSheet card={editing === 'new' ? null : editing} suggestions={known} members={members} onClose={() => setEditing(null)} />}
      {paying && <PayCardSheet d={paying} onClose={() => setPaying(null)} />}
    </>
  )
}

/** One card: whose, due when, the split, and paid or not. */
export function CardRow({ d, members, onPay, onEdit }: { d: CardDue; members: Member[]; onPay: () => void; onEdit?: () => void }) {
  const { household } = useHousehold()
  const undo = useFinanceChange(household.id, (id: string) => supabase.from('finance_paid').delete().eq('id', id))
  const owner = members.find((m) => m.id === d.card.owner_id)
  const s = d.statement
  return (
    <li className="flex items-center gap-3 py-2.5">
      {owner ? <MemberAvatar member={owner} /> : <span className="flex size-9 items-center justify-center rounded-full bg-stone-100 text-lg">💳</span>}
      <button type="button" className="min-w-0 flex-1 text-left" onClick={onEdit} disabled={!onEdit}>
        <p className="font-bold">
          {d.card.name}{' '}
          {!d.paid && d.days <= 7 && <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-extrabold ${d.days < 0 ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{dueIn(d.days)}</span>}
        </p>
        <p className="truncate text-xs text-stone-500">
          {d.paid ? `paid ${shortDate(d.paid.paid_on)} · next ${shortDate(d.next)}` : `due ${shortDate(d.due, true)}`}
          {!d.paid && s && ` · 👪 ${dollars(s.family)} · 🔒 ${dollars(s.personal)}`}
          {d.card.autopay && ' · autopay'}
        </p>
      </button>
      <div className="text-right">
        <p className="font-bold">{d.paid ? dollars(d.paid.amount) : s ? dollars(s.total) : '–'}</p>
        {d.paid ? (
          <button type="button" className={donePill} onClick={() => confirm(`Mark ${d.card.name} not paid for this month?`) && undo.mutate(d.paid!.id)} aria-label={`${d.card.name} paid, undo`}>
            ✓ paid
          </button>
        ) : (
          <button type="button" className={pillButton} onClick={onPay} aria-label={`Pay ${d.card.name}`}>
            Paid?
          </button>
        )}
      </div>
    </li>
  )
}

/** Mark a card paid: all of it, only the joint part, or another amount; and take the joint part off checking. */
export function PayCardSheet({ d, onClose }: { d: CardDue; onClose: () => void }) {
  const { household } = useHousehold()
  const s = d.statement
  const [how, setHow] = useState<'all' | 'joint' | 'other'>(s ? 'all' : 'other')
  const [other, setOther] = useState('')
  const [fromJointText, setFromJointText] = useState('')
  const [takeOff, setTakeOff] = useState(true)
  const [on, setOn] = useState(today())
  const amount = how === 'all' ? Number(s?.total ?? 0) : how === 'joint' ? Number(s?.family ?? 0) : (parseAmount(other) ?? NaN)
  const jointPart = s ? Math.min(Number(s.family), amount) : (parseAmount(fromJointText) ?? amount)
  const save = useFinanceChange(household.id, () =>
    supabase.from('finance_paid').upsert(
      { household_id: household.id, kind: 'card', ref_id: d.card.id, month: d.month, amount, from_joint: takeOff && jointPart > 0 ? jointPart : 0, paid_on: on },
      { onConflict: 'household_id,kind,ref_id,month' },
    ),
  )
  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm font-bold ${on ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-200 bg-white text-stone-600'}`
  return (
    <Sheet title={`Pay ${d.card.name} · due ${shortDate(d.due)}`} onClose={onClose}>
      {s ? (
        <div className="rounded-2xl bg-stone-50 p-3 text-sm">
          <p className="mb-2 text-xs text-stone-500">
            Statement {shortDate(s.period_from)} – {shortDate(s.period_to)} · from the Money app
          </p>
          <p className="flex justify-between">
            <span>👪 From joint checking</span>
            <b>{dollars(s.family, true)}</b>
          </p>
          <p className="mt-1 flex justify-between">
            <span>🔒 From your own account</span>
            <b>{dollars(s.personal, true)}</b>
          </p>
          {Number(s.owed) + Number(s.returns) !== 0 && (
            <p className="mt-1 flex justify-between text-stone-600">
              <span>🤝 Owed to you · ↩️ returns</span>
              <span>{dollars(Number(s.owed) + Number(s.returns), true)}</span>
            </p>
          )}
          {Number(s.unsorted) !== 0 && (
            <p className="mt-1 flex justify-between text-amber-800">
              <span>❓ Not sorted yet</span>
              <span>{dollars(s.unsorted, true)}</span>
            </p>
          )}
          <p className="mt-2 flex justify-between border-t border-stone-200 pt-2 text-stone-600">
            <span>Statement total</span>
            <b>{dollars(s.total, true)}</b>
          </p>
        </div>
      ) : (
        <p className="text-sm text-stone-600">No statement from the Money app for this one yet. Type what you paid.</p>
      )}
      {s && (
        <div>
          <p className="mb-1.5 text-sm font-semibold text-stone-700">Paid</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="How much was paid">
            <button type="button" className={chip(how === 'all')} onClick={() => setHow('all')}>
              All of it
            </button>
            <button type="button" className={chip(how === 'joint')} onClick={() => setHow('joint')}>
              Only the joint part
            </button>
            <button type="button" className={chip(how === 'other')} onClick={() => setHow('other')}>
              Another amount
            </button>
          </div>
        </div>
      )}
      {how === 'other' && <MoneyField label="Amount paid" value={other} onChange={setOther} invalid={Number.isNaN(parseAmount(other))} />}
      {!s && <MoneyField label="How much of it from joint checking" value={fromJointText} onChange={setFromJointText} hint="Leave empty if all of it" />}
      <TextField label="Paid on" type="date" value={on} onChange={(e) => setOn(e.target.value)} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={takeOff} onChange={(e) => setTakeOff(e.target.checked)} className="size-5 accent-brand-700" />
        Take {dollars(jointPart > 0 ? jointPart : 0, true)} off joint checking
      </label>
      <ErrorText error={save.error} />
      <Button className="w-full" busy={save.isPending} disabled={!(amount > 0)} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
        ✓ Mark paid
      </Button>
    </Sheet>
  )
}

function CardSheet({ card, suggestions, members, onClose }: { card: FinanceCard | null; suggestions: string[]; members: Member[]; onClose: () => void }) {
  const { household } = useHousehold()
  const [name, setName] = useState(card?.name ?? suggestions[0] ?? '')
  const [owner, setOwner] = useState(card?.owner_id ?? '')
  const [dueDay, setDueDay] = useState(String(card?.due_day ?? ''))
  const [autopay, setAutopay] = useState(card?.autopay ?? false)
  const day = Number(dueDay)
  const row = { household_id: household.id, name: name.trim(), owner_id: owner || null, due_day: day, autopay }
  const save = useFinanceChange(household.id, () => (card ? supabase.from('finance_cards').update(row).eq('id', card.id) : supabase.from('finance_cards').insert(row)))
  const remove = useFinanceChange(household.id, () => supabase.from('finance_cards').delete().eq('id', card!.id))
  return (
    <Sheet title={card ? card.name : 'Add a card'} onClose={onClose}>
      <TextField label="Name (as in the Money app)" value={name} onChange={(e) => setName(e.target.value)} list="card-names" />
      <datalist id="card-names">
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-stone-700">Whose</p>
        <div className="flex flex-wrap gap-1.5">
          {[...members.filter((m) => m.role === 'adult').map((m) => [m.id, m.display_name] as const), ['', 'Joint'] as const].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={owner === id} onClick={() => setOwner(id)} className={`rounded-full border px-3 py-1.5 text-sm font-bold ${owner === id ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-200 bg-white text-stone-600'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <TextField label="Payment due on day" inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="17" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={autopay} onChange={(e) => setAutopay(e.target.checked)} className="size-5 accent-brand-700" /> Autopay is on
      </label>
      <ErrorText error={save.error ?? remove.error} />
      <Button className="w-full" busy={save.isPending} disabled={!name.trim() || !(day >= 1 && day <= 31)} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
        Save
      </Button>
      {card && (
        <Button variant="ghost" className="w-full text-rose-700" onClick={() => confirm(`Remove ${card.name}?`) && remove.mutate(undefined, { onSuccess: onClose })}>
          Remove this card
        </Button>
      )}
    </Sheet>
  )
}
