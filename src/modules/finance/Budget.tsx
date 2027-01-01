import { useState } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { CATEGORIES } from '../../core/money/categories'
import { budgetUse, nextMonth } from '../../core/finance/finance'
import { dollars, parseAmount, useFinance, useFinanceChange } from '../../core/finance/hooks'
import { supabase } from '../../lib/supabase'
import type { BudgetLine, BudgetMonth, Member } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { MoneyField } from '../../ui/MoneyField'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { Bar, Header, pillButton, today } from './bits'

const prevMonth = (m: string) => {
  const [y, mo] = m.split('-').map(Number)
  return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`
}
const monthLabel = (m: string, long = false) => new Date(`${m}-15T12:00:00`).toLocaleDateString('en-US', { month: long ? 'long' : 'short' })

/** The monthly budget: each line, its amount, and what both of you spent (from the Money app). */
export function BudgetScreen() {
  const { household } = useHousehold()
  const finance = useFinance(household.id)
  const members = useHouseholdMembers(household.id).data ?? []
  const [month, setMonth] = useState(today().slice(0, 7))
  const [editing, setEditing] = useState<BudgetLine | 'new' | null>(null)
  if (!finance.data) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const use = budgetUse(finance.data.budget, finance.data.uploads, month)
  const seg = (m: string, label: string) => (
    <button key={m} type="button" aria-pressed={m === month} onClick={() => setMonth(m)} className={`rounded-xl py-2 text-sm font-bold ${m === month ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}>
      {label}
    </button>
  )

  return (
    <>
      <Header
        title="📊 Budget"
        right={
          <button type="button" className={pillButton} onClick={() => setEditing('new')}>
            ＋ Add
          </button>
        }
      />
      <div className="grid grid-cols-3 rounded-2xl bg-stone-100 p-1" role="group" aria-label="Month">
        {seg(prevMonth(month), monthLabel(prevMonth(month)))}
        {seg(month, monthLabel(month, true))}
        {seg(nextMonth(month), monthLabel(nextMonth(month)))}
      </div>
      <Card className="py-1">
        <ul className="divide-y divide-stone-100" aria-label="Budget">
          {use.map((u) => (
            <li key={u.line.id} className="py-3">
              <div className="flex items-center justify-between gap-2">
                <b>
                  {u.line.emoji} {u.line.name}
                </b>
                <button type="button" className={pillButton} onClick={() => setEditing(u.line)} aria-label={`Edit ${u.line.name}`}>
                  {dollars(u.line.amount)} / month
                </button>
              </div>
              <div className="mt-1.5 flex justify-between text-xs text-stone-500">
                <span>Money: {u.line.money_category}</span>
                <span>
                  <b className={u.left < 0 ? 'text-rose-700' : 'text-stone-900'}>{dollars(u.spent)}</b> spent · {u.left < 0 ? `${dollars(-u.left)} over` : `${dollars(u.left)} left`}
                </span>
              </div>
              <Bar share={u.share} label={`${u.line.name} spent`} />
              <ByMember byMember={u.byMember} members={members} />
            </li>
          ))}
        </ul>
      </Card>
      <Uploaded uploads={finance.data.uploads} month={month} members={members} />
      {editing && <LineSheet line={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function ByMember({ byMember, members }: { byMember: Record<string, number>; members: Member[] }) {
  const parts = members.filter((m) => byMember[m.id]).map((m) => `${m.avatar ?? ''} ${m.display_name} ${dollars(byMember[m.id])}`.trim())
  return parts.length ? <p className="mt-1 text-xs text-stone-500">{parts.join(' · ')}</p> : null
}

/** Who has uploaded this month from the Money app. */
export function Uploaded({ uploads, month, members }: { uploads: BudgetMonth[]; month: string; members: Member[] }) {
  const when = members
    .map((m) => {
      const last = uploads.filter((u) => u.member_id === m.id && u.month === `${month}-01`).sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at))[0]
      return last ? `${m.display_name} uploaded ${new Date(last.uploaded_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : null
    })
    .filter(Boolean)
  return <p className="mx-1 text-xs text-stone-500">{when.length ? `From the Money app · ${when.join(', ')}` : 'Nothing uploaded from the Money app for this month yet.'}</p>
}

function LineSheet({ line, onClose }: { line: BudgetLine | null; onClose: () => void }) {
  const { household } = useHousehold()
  const spend = CATEGORIES.filter((c) => c.kind === 'spend')
  const [name, setName] = useState(line?.name ?? '')
  const [emoji, setEmoji] = useState(line?.emoji ?? '')
  const [category, setCategory] = useState(line?.money_category ?? '')
  const [text, setText] = useState(line ? String(line.amount) : '')
  const [more, setMore] = useState(false)
  const amount = parseAmount(text)
  const row = { household_id: household.id, name: name.trim(), emoji: emoji || spend.find((c) => c.name === category)?.icon || null, money_category: category, amount: amount! }
  const save = useFinanceChange(household.id, () => (line ? supabase.from('budget_lines').update(row).eq('id', line.id) : supabase.from('budget_lines').insert(row)))
  const remove = useFinanceChange(household.id, () => supabase.from('budget_lines').delete().eq('id', line!.id))
  const shown = more ? spend : spend.slice(0, 8)
  return (
    <Sheet title={line ? line.name : 'Add to the budget'} onClose={onClose}>
      <div className="flex gap-2">
        <TextField label="Icon" className="w-20" value={emoji} onChange={(e) => setEmoji(e.target.value.slice(0, 4))} />
        <TextField label="Name" className="flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Cats" />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-stone-700">Counts from the Money app’s</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Money category">
          {[...shown, ...spend.filter((c) => c.name === category && !shown.includes(c))].map((c) => (
            <button
              key={c.name}
              type="button"
              aria-pressed={category === c.name}
              onClick={() => {
                setCategory(c.name)
                if (!name.trim()) setName(c.name)
              }}
              className={`rounded-full border px-3 py-1.5 text-sm font-bold ${category === c.name ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-200 bg-white text-stone-600'}`}
            >
              {c.icon} {c.name}
            </button>
          ))}
          {!more && (
            <button type="button" onClick={() => setMore(true)} className="rounded-full border border-stone-200 px-3 py-1.5 text-sm font-bold text-stone-600">
              more ▾
            </button>
          )}
        </div>
      </div>
      <MoneyField label="Each month" value={text} onChange={setText} invalid={Number.isNaN(amount)} />
      <ErrorText error={save.error ?? remove.error} />
      <Button className="w-full" busy={save.isPending} disabled={!name.trim() || !category || !amount} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
        {line ? 'Save' : 'Add'}
      </Button>
      {line && (
        <Button variant="ghost" className="w-full text-rose-700" onClick={() => confirm(`Remove ${line.name} from the budget?`) && remove.mutate(undefined, { onSuccess: onClose })}>
          Remove from the budget
        </Button>
      )}
    </Sheet>
  )
}
