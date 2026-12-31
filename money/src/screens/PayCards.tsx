import { useState } from 'react'
import { breakdown, recentCycles } from '../../../src/core/money/statements'
import type { Go } from '../App'
import { useMoney } from '../data'
import { closeDays, hiddenCards, saveCloseDay, saveHiddenCards } from '../local'
import { Card, field, money } from '../ui'

/** "2026-11-23" → "11/23/26", as on the statement. */
const short = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}/${iso.slice(2, 4)}`

/**
 * What to pay each card for a statement: the family part from the joint
 * account, the personal part from your own. Each card's closing day is
 * remembered on this Mac.
 */
export function PayCards({ go }: { go: Go }) {
  const { parts, rows } = useMoney()
  const allCards = [...new Set(rows.map((r) => r.account))].filter((a) => a !== 'Bank' && a !== 'Venmo').sort()
  const [hidden, setHidden] = useState(hiddenCards)
  const [showHidden, setShowHidden] = useState(false)
  const cards = allCards.filter((c) => showHidden || !hidden.includes(c))
  const hide = (card: string, on: boolean) => setHidden(saveHiddenCards(on ? [...hidden, card] : hidden.filter((c) => c !== card)))
  const [days, setDays] = useState(closeDays)
  const today = new Date().toLocaleDateString('en-CA')
  const [picked, setPicked] = useState<Record<string, number>>({})
  if (!allCards.length) return null

  return (
    <Card
      title="💳 Pay your cards"
      right={
        hidden.length > 0 ? (
          <button type="button" className="text-xs font-bold text-brand-700 underline" onClick={() => setShowHidden(!showHidden)}>
            {showHidden ? 'Hide them again' : `Show ${hidden.length} hidden`}
          </button>
        ) : (
          <span className="text-xs text-stone-500">set each card’s closing day once · ✕ hides a card</span>
        )
      }
    >
      <table className="w-full text-sm" aria-label="Pay your cards">
        <thead>
          <tr className="text-left text-[11px] tracking-wider text-stone-500 uppercase">
            <th className="py-1">Card</th>
            <th>Statement</th>
            <th className="text-right">Total</th>
            <th className="text-right">👪 From joint</th>
            <th className="text-right">🔒 From yours</th>
            <th className="text-right">🤝 Owed to you</th>
            <th className="text-right">↩️ Returns</th>
            <th className="text-right">❓ Not sorted</th>
          </tr>
        </thead>
        <tbody>
          {cards.map((card) => {
            const day = days[card]
            const cycles = day ? recentCycles(day, today, 6) : []
            // The last closed statement, unless you pick another.
            const c = cycles[picked[card] ?? 1]
            const b = c ? breakdown(parts, card, c.from, c.to) : null
            return (
              <tr key={card} className="border-t border-stone-100 align-top">
                <td className="py-2 pr-2">
                  <b className={hidden.includes(card) ? 'text-stone-400' : ''}>{card}</b>
                  <button
                    type="button"
                    aria-label={hidden.includes(card) ? `Show ${card}` : `Hide ${card}`}
                    title={hidden.includes(card) ? 'Show this card again' : 'Hide this card here'}
                    className="ml-1.5 text-xs text-stone-400 hover:text-stone-700"
                    onClick={() => hide(card, !hidden.includes(card))}
                  >
                    {hidden.includes(card) ? '↺ show' : '✕'}
                  </button>
                  <label className="mt-0.5 flex items-center gap-1 text-[11.5px] text-stone-500">
                    closes on day
                    <input
                      aria-label={`${card} closing day`}
                      inputMode="numeric"
                      className={`${field} w-11 px-1 py-0 text-center text-xs`}
                      value={day ?? ''}
                      onChange={(e) => {
                        const d = Number(e.target.value.replace(/\D/g, '').slice(0, 2))
                        if (d >= 1 && d <= 31) setDays(saveCloseDay(card, d))
                      }}
                    />
                  </label>
                </td>
                {!c || !b ? (
                  <td colSpan={7} className="py-2 text-xs text-stone-500">
                    Type the day this card’s statement closes (it’s on the statement, e.g. 22 for “11/23 – 12/22”).
                  </td>
                ) : (
                  <>
                    <td className="py-2 pr-2">
                      <select aria-label={`${card} statement`} className={`${field} w-auto px-1 py-0.5 text-xs`} value={picked[card] ?? 1} onChange={(e) => setPicked({ ...picked, [card]: Number(e.target.value) })}>
                        {cycles.map((x, i) => (
                          <option key={x.to} value={i}>
                            {short(x.from)} – {short(x.to)}
                            {x.open ? ' (so far)' : ''}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 text-right font-bold">{money(b.total)}</td>
                    <td className="py-2 text-right text-base font-extrabold text-brand-800">{money(b.family)}</td>
                    <td className="py-2 text-right text-base font-extrabold">{money(b.personal)}</td>
                    <td className="py-2 text-right text-stone-600">{b.owed ? money(b.owed) : '–'}</td>
                    <td className="py-2 text-right text-stone-600">{b.returns ? money(b.returns) : '–'}</td>
                    <td className="py-2 text-right">
                      {b.unsortedCount ? (
                        <button type="button" className="font-bold text-amber-800 underline" onClick={() => go('transactions', { account: card, from: c.from, to: c.to, category: '?' })}>
                          {money(b.unsorted)} ({b.unsortedCount})
                        </button>
                      ) : (
                        '✓'
                      )}
                      {b.other ? <span className="block text-[11px] text-stone-400">+ {money(b.other)} other</span> : null}
                    </td>
                  </>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-stone-500">
        Total = joint + yours + owed to you + returns + not sorted. Owed to you and returns come back later: pay them from whichever account you like. Sort the ❓ ones first.
      </p>
    </Card>
  )
}
