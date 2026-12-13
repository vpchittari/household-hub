import { useState } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { useChoreLog } from '../../core/tasks/hooks'
import { periodStart, shares, tally, type Period } from '../../core/tasks/stats'
import { MemberAvatar } from '../../ui/Avatars'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'

/**
 * Top of the Chores tab: a bar split by who did how many chores this week
 * (or this month), each person in their own colour, with effort points
 * underneath. Cat care chores count too.
 */
export function WhoDidWhat() {
  const { household } = useHousehold()
  const members = useHouseholdMembers(household.id)
  // Six weeks always covers "this month".
  const log = useChoreLog(household.id, 6)
  const [period, setPeriod] = useState<Period>('week')

  const people = members.data ?? []
  const effortOf = new Map([...(log.data?.tasks.values() ?? [])].map((t) => [t.id, { id: t.id, title: t.title, effort: t.effort }]))
  const tallies = tally(log.data?.logs ?? [], effortOf, people.map((m) => m.id), periodStart(period, new Date()))
  const pct = shares(tallies)
  const total = tallies.reduce((n, t) => n + t.chores, 0)
  const summary = tallies.map((t) => `${people.find((m) => m.id === t.memberId)?.display_name}: ${t.chores}`).join(', ')

  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{period === 'week' ? 'This week' : 'This month'}</h2>
        <div className="flex gap-1.5" role="group" aria-label="Count chores for">
          {(['week', 'month'] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className={`min-h-8 rounded-full px-3 text-xs font-bold ring-1 ${period === p ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-600 ring-stone-200'}`}
            >
              {p === 'week' ? 'Week' : 'Month'}
            </button>
          ))}
        </div>
      </div>

      {log.isSuccess && members.isSuccess && (
        <>
          <div role="img" aria-label={`Chores done ${period === 'week' ? 'this week' : 'this month'}. ${summary}`} className="my-2.5 flex h-8 gap-0.5 overflow-hidden rounded-full bg-stone-100">
            {total === 0 ? (
              <span className="flex flex-1 items-center justify-center text-xs font-semibold text-stone-500">Nothing logged yet</span>
            ) : (
              tallies.map((t, i) => {
                const m = people.find((p) => p.id === t.memberId)
                if (!m || t.chores === 0) return null
                const last = i === tallies.length - 1
                return (
                  <span
                    key={t.memberId}
                    className={`flex min-w-14 items-center gap-1.5 px-2 text-sm font-extrabold text-white ${last && i > 0 ? 'flex-row-reverse' : ''}`}
                    style={{ flexBasis: `${pct[i]}%`, flexGrow: 1, backgroundColor: m.color }}
                  >
                    <MemberAvatar member={m} size="sm" />
                    {t.chores}
                  </span>
                )
              })
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
            {tallies.map((t) => {
              const m = people.find((p) => p.id === t.memberId)
              return (
                <span key={t.memberId}>
                  <b>{m?.display_name}</b>{' '}
                  <span className="text-stone-500">
                    · {t.chores} {t.chores === 1 ? 'chore' : 'chores'} · {t.effort} effort
                  </span>
                </span>
              )
            })}
          </div>
        </>
      )}
      <ErrorText error={log.error ?? members.error} />
    </Card>
  )
}
