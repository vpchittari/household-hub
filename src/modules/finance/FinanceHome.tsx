import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { budgetUse, cardsDue, estimateChecking, jarTotals, nextPayDay, stillToPay, type CardDue } from '../../core/finance/finance'
import { dollars, useFinance } from '../../core/finance/hooks'
import { Card } from '../../ui/Card'
import { Bar, Section, shortDate, today } from './bits'
import { Uploaded } from './Budget'
import { CardRow, PayCardSheet } from './Cards'

/** Everything at a glance: joint checking, cards due, this month's budget, savings. */
export function FinanceHome() {
  const { household } = useHousehold()
  const finance = useFinance(household.id)
  const members = useHouseholdMembers(household.id).data ?? []
  const [paying, setPaying] = useState<CardDue | null>(null)
  if (finance.isError) return <p className="py-10 text-center text-rose-700">Couldn’t load Finance. Is the finance migration run? (docs/setup.md)</p>
  if (!finance.data) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const f = finance.data
  const day = today()
  const est = estimateChecking(f.checking, f.pay, f.moves, f.paid, day)
  const cards = cardsDue(f.cards, f.statements, f.paid, day)
  const still = stillToPay(f.bills, cards, f.paid, day)
  const budget = budgetUse(f.budget, f.uploads, day)
  const savings = jarTotals(f.jars, f.moves)
  const name = (id: string) => members.find((m) => m.id === id)?.display_name ?? ''

  return (
    <>
      <div className="flex items-center justify-between pt-2">
        <h1 className="text-2xl font-bold">Finance 💰</h1>
        <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-600">{new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
      </div>

      <Link to="checking" className="block rounded-3xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-stone-500">🏦 Joint checking</span>
          <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11.5px] font-extrabold text-brand-800">{est ? 'estimated' : 'set up'}</span>
        </div>
        {est ? (
          <>
            <p className="text-[32px] font-extrabold" aria-label="Joint checking estimate">
              {dollars(est.balance)}
            </p>
            <p className="text-xs text-stone-500">
              {f.pay
                .map((p) => `+ ${dollars(p.amount)} ${name(p.member_id)} on ${shortDate(nextPayDay(p, day), true)}`)
                .join(' · ') || 'Add your pay to keep this up to date'}
            </p>
            {still > 0 && (
              <>
                <Bar share={est.balance > 0 ? Math.min(1, still / est.balance) : 1} tone={still > est.balance ? 'rose' : 'brand'} label="Still to pay this month" />
                <p className="mt-1 flex justify-between text-xs text-stone-500">
                  <span>{dollars(still)} still to pay this month</span>
                  <span>after: {dollars(est.balance - still)}</span>
                </p>
              </>
            )}
          </>
        ) : (
          <p className="mt-1 text-stone-600">Type today’s balance and your pay, and it keeps an estimate for you →</p>
        )}
      </Link>

      <Section title="💳 Cards due" to="cards" link={cards.length ? 'All ›' : 'Add ›'} />
      {cards.length ? (
        <Card className="py-1">
          <ul className="divide-y divide-stone-100" aria-label="Cards due">
            {cards.map((d) => (
              <CardRow key={d.card.id} d={d} members={members} onPay={() => setPaying(d)} />
            ))}
          </ul>
        </Card>
      ) : (
        <Card>
          <p className="text-sm text-stone-600">Add the cards you pay each month to see when each is due and how much, split into what comes from joint and what’s personal.</p>
        </Card>
      )}

      <Section title={`📊 Budget · ${new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'long' })}`} to="budget" link="Edit ›" />
      <Card>
        <ul className="space-y-3" aria-label="Budget this month">
          {budget.map((u) => (
            <li key={u.line.id}>
              <p className="flex justify-between text-sm">
                <b>
                  {u.line.emoji} {u.line.name}
                </b>
                <span>
                  <b className={u.left < 0 ? 'text-rose-700' : ''}>{dollars(u.spent)}</b> <span className="text-stone-500">of {dollars(u.line.amount)}</span>
                </span>
              </p>
              <Bar share={u.share} label={`${u.line.name} spent`} />
            </li>
          ))}
        </ul>
        <div className="mt-2">
          <Uploaded uploads={f.uploads} month={day.slice(0, 7)} members={members} />
        </div>
      </Card>

      <Section title="🫙 Joint savings" to="savings" link={savings.jars.length ? `${dollars(savings.total)} ›` : 'Start ›'} />
      {savings.jars.length ? (
        <div className="grid grid-cols-2 gap-2">
          {savings.jars.slice(0, 4).map((j) => (
            <Link key={j.jar.id} to="savings" className="rounded-3xl bg-white px-3 py-2.5 shadow-soft ring-1 ring-stone-900/5">
              <p className="text-sm font-bold">
                {j.jar.emoji} {j.jar.name}
              </p>
              <p className="text-xs text-stone-500">
                {dollars(j.total)}
                {j.goal ? ` of ${dollars(j.goal)}` : ''}
              </p>
              <Bar share={j.share} tone="gold" label={`${j.jar.name} saved`} />
            </Link>
          ))}
        </div>
      ) : (
        <Card>
          <p className="text-sm text-stone-600">Joint savings starts at $0. Make a jar for each thing you’re saving for.</p>
        </Card>
      )}
      {paying && <PayCardSheet d={paying} onClose={() => setPaying(null)} />}
    </>
  )
}
