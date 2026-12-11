import { useState } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useOpenSupply, useRestockSupply } from '../../core/cats/hooks'
import { countWord, daysLeft, describeDaysLeft, supplyLevel, type SupplyLevel } from '../../core/cats/supplies'
import type { PetSupply } from '../../lib/database.types'
import { ErrorText } from '../../ui/ErrorText'

export const SUPPLY_STYLE: Record<SupplyLevel, { tile: string; badge: string; text: string; emoji: string; cell: string }> = {
  good: { tile: 'bg-emerald-50 ring-emerald-200', badge: 'bg-emerald-500 text-white', text: 'text-emerald-700', emoji: '✨', cell: 'bg-emerald-400' },
  low: { tile: 'bg-orange-50 ring-orange-300', badge: 'bg-orange-400 text-white', text: 'text-orange-700', emoji: '⚠️', cell: 'bg-orange-400' },
  out: { tile: 'bg-rose-50 ring-rose-300', badge: 'bg-rose-500 text-white', text: 'text-rose-700', emoji: '❗', cell: 'bg-rose-400' },
}

/** "Last box: buy more", "Out: buy more", "4 boxes · about 4 months left". */
export function supplyStatusText(s: PetSupply, now: Date): string {
  const level = supplyLevel(s)
  if (level === 'out') return 'Out: buy more'
  if (level === 'low') return s.count === 1 ? `Last ${s.unit}: buy more` : `Only ${countWord(s.count, s.unit)} left: buy more`
  const left = daysLeft(s, now)
  return left === null ? 'Plenty' : `${describeDaysLeft(left)} left`
}

/**
 * A supply (litter, dry food…): how many, a bar of them, and two buttons.
 * "Opened one" counts one down (the last one goes on the shopping list);
 * "Bought" adds some.
 */
export function SupplyRow({ supply, now }: { supply: PetSupply; now: Date }) {
  const { household, member } = useHousehold()
  const open = useOpenSupply(household.id)
  const restock = useRestockSupply(household.id)
  const [buying, setBuying] = useState(false)
  const level = supplyLevel(supply)
  const style = SUPPLY_STYLE[level]
  const cells = Math.max(supply.count, 1)

  return (
    <li className={`rounded-3xl p-3 ring-1 ${style.tile}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-3xl shadow-soft">
          {supply.icon || '📦'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{supply.name}</p>
          <p className={`text-sm font-semibold ${style.text}`}>
            {countWord(supply.count, supply.unit)}
            {supply.unit_note ? ` (${supply.unit_note} each)` : ''}
          </p>
          <p className={`text-xs ${level === 'good' ? 'text-stone-500' : `font-semibold ${style.text}`}`}>{supplyStatusText(supply, now)}</p>
        </div>
        <span aria-hidden className={`rounded-full px-2 py-0.5 text-xs font-bold ${style.badge}`}>
          {style.emoji}
        </span>
      </div>

      {/* One block per box/bag/case. */}
      <div aria-hidden className="mt-2 flex gap-1">
        {Array.from({ length: Math.min(cells, 12) }, (_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${supply.count === 0 ? 'bg-rose-200' : style.cell}`} />
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={supply.count === 0 || open.isPending}
          onClick={() => open.mutate({ supply, value: member.id })}
          className="min-h-11 rounded-xl bg-white px-3 text-sm font-semibold text-stone-800 ring-1 ring-stone-200 disabled:opacity-40"
        >
          Opened a new {supply.unit}
        </button>
        <button
          type="button"
          aria-expanded={buying}
          onClick={() => setBuying((b) => !b)}
          className="min-h-11 rounded-xl bg-white px-3 text-sm font-semibold text-brand-800 ring-1 ring-stone-200"
        >
          + Bought more
        </button>
      </div>

      {buying && (
        <div className="mt-2 rounded-2xl bg-white p-2">
          <p className="mb-1 px-1 text-xs text-stone-500">How many {countWord(2, supply.unit).split(' ')[1]} did you buy?</p>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 6].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => restock.mutate({ supply, value: { memberId: member.id, added: n } }, { onSuccess: () => setBuying(false) })}
                className="min-h-10 min-w-12 rounded-full bg-brand-50 px-3 text-sm font-bold text-brand-800 ring-1 ring-brand-200"
              >
                +{n}
              </button>
            ))}
          </div>
        </div>
      )}
      <ErrorText error={open.error ?? restock.error} />
    </li>
  )
}
