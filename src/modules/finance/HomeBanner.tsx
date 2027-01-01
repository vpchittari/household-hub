import { Link } from 'react-router-dom'
import { useHousehold } from '../../core/household/HouseholdContext'
import { cardsDue } from '../../core/finance/finance'
import { dollars, useFinance } from '../../core/finance/hooks'
import { dueIn, today } from './bits'

/** On Home: cards due in the next 5 days (or late) that aren't marked paid. */
export default function FinanceBanner() {
  const { household } = useHousehold()
  const finance = useFinance(household.id)
  if (!finance.data) return null
  const soon = cardsDue(finance.data.cards, finance.data.statements, finance.data.paid, today()).filter((d) => !d.paid && !d.card.autopay && d.days <= 5)
  if (!soon.length) return null
  return (
    <ul className="space-y-2" aria-label="Cards due soon">
      {soon.map((d) => (
        <li key={d.card.id}>
          <Link to="/finance" className={`flex items-center justify-between gap-3 rounded-3xl px-4 py-3 shadow-soft ring-1 ${d.days < 0 ? 'bg-rose-50 ring-rose-200' : 'bg-white ring-stone-900/5'}`}>
            <span className="min-w-0">
              <b>
                💳 {d.card.name} {dueIn(d.days)}
              </b>
              {d.statement && (
                <span className="block text-xs text-stone-500">
                  👪 {dollars(d.statement.family)} from joint · 🔒 {dollars(d.statement.personal)} personal
                </span>
              )}
            </span>
            <b>{d.statement ? dollars(d.statement.total) : ''}</b>
          </Link>
        </li>
      ))}
    </ul>
  )
}
