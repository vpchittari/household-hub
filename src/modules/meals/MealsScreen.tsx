import { useState } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Copy } from 'lucide-react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useMealSlots, usePlanMany } from '../../core/meals/hooks'
import { copyWeek, cookTally, isEmpty, monthStart, shiftDay, SLOTS, slotSummary, weekDays, weekStart, ymd } from '../../core/meals/plan'
import type { MealSlotKey } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { Toast } from '../../ui/Toast'
import { KitchenTabs } from '../kitchen/KitchenTabs'
import { SlotSheet } from './SlotSheet'
import { dayName, Faces, useMembers, useRecentSlots } from './shared'

/**
 * Kitchen → Meals: who cooked (this week or month), the meal log, and the
 * week's plan, day by day. Tap a meal to plan or change it.
 */
export function MealsScreen() {
  const { household } = useHousehold()
  const today = ymd(new Date())
  const [start, setStart] = useState(weekStart(new Date()))
  const days = weekDays(start)
  // This week and the one before (to copy from).
  const week = useMealSlots(household.id, shiftDay(start, -7), shiftDay(start, 6))
  const planMany = usePlanMany(household.id)
  const { byId } = useMembers()
  const [open, setOpen] = useState<{ day: string; slot: MealSlotKey } | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const slots = week.data ?? []
  const find = (day: string, slot: MealSlotKey) => slots.find((s) => s.day === day && s.slot === slot)
  const toCopy = copyWeek(slots, shiftDay(start, -7), start)
  const thisWeek = start === weekStart(new Date())

  return (
    <>
      <h1 className="pt-2 text-2xl font-bold">Kitchen 🍳</h1>
      <KitchenTabs current="meals" />
      <WhoCooked />
      <Link to="log" className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 font-bold shadow-soft ring-1 ring-stone-900/5">
        <span>
          📋 Meal log <span className="text-sm font-medium text-stone-500">· what we ate, day by day</span>
        </span>
        <ChevronRight aria-hidden className="size-4 text-stone-400" />
      </Link>

      <section aria-label="Meal plan" className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <button type="button" onClick={() => setStart(shiftDay(start, -7))} aria-label="Week before" className="flex size-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100">
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <h2 className="text-sm font-bold tracking-wide text-stone-500 uppercase">
            {thisWeek ? 'This week' : start === shiftDay(weekStart(new Date()), 7) ? 'Next week' : 'Week'} · {format(parseISO(start), 'MMM d')}–{format(parseISO(days[6]), parseISO(days[6]).getMonth() === parseISO(start).getMonth() ? 'd' : 'MMM d')}
          </h2>
          <button type="button" onClick={() => setStart(shiftDay(start, 7))} aria-label="Week after" className="flex size-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100">
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
        {week.isSuccess && toCopy.length > 0 && (
          <button
            type="button"
            onClick={() => planMany.mutate(toCopy, { onSuccess: () => setToast(`Copied ${toCopy.length} ${toCopy.length === 1 ? 'meal' : 'meals'} from last week`) })}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-brand-50 py-2.5 text-sm font-bold text-brand-800 ring-1 ring-brand-100"
          >
            <Copy aria-hidden className="size-4" /> Copy last week ({toCopy.length} {toCopy.length === 1 ? 'meal' : 'meals'})
          </button>
        )}
        <ErrorText error={week.error ?? planMany.error} />
        {week.isSuccess &&
          days.map((day) => (
            <section key={day} aria-label={dayName(day, true)} className={`rounded-3xl bg-white px-3 py-2 shadow-soft ring-1 ${day === today ? 'ring-2 ring-brand-600' : 'ring-stone-900/5'}`}>
              <h3 className="px-1 pt-1 text-sm font-extrabold">{day === today ? `${format(parseISO(day), 'EEE')} · today` : format(parseISO(day), 'EEE MMM d')}</h3>
              <ul>
                {SLOTS.map(({ key, short, label }) => {
                  const s = find(day, key)
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => setOpen({ day, slot: key })}
                        aria-label={`${format(parseISO(day), 'EEEE')} ${label}: ${isEmpty(s) ? 'nothing planned' : slotSummary(s)}`}
                        className="flex min-h-9 w-full items-center gap-2 rounded-xl px-1 text-left text-sm hover:bg-stone-50"
                      >
                        <span className="w-14 shrink-0 text-[11px] font-bold tracking-wide text-stone-400 uppercase">{short}</span>
                        <span className={`min-w-0 flex-1 truncate ${isEmpty(s) ? 'text-stone-300' : ''}`}>
                          {isEmpty(s) ? '＋' : slotSummary(s, true)}
                          {s?.items.some((i) => i.prep) && ' ♻️'}
                        </span>
                        {s && s.cooked_by.length > 0 && <Faces ids={s.cooked_by} byId={byId} />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
      </section>

      {open && <SlotSheet day={open.day} slot={open.slot} current={find(open.day, open.slot)} onClose={() => setOpen(null)} />}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  )
}

/** Who cooked this week (or month): a bar split by person, like Chores. */
function WhoCooked() {
  const slots = useRecentSlots()
  const { people, byId } = useMembers()
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const now = new Date()
  const tally = cookTally(slots.data ?? [], people.map((m) => m.id), period === 'week' ? weekStart(now) : monthStart(now)).filter((t) => t.meals > 0)
  const total = tally.reduce((n, t) => n + t.meals, 0)

  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Who cooked · {period === 'week' ? 'this week' : 'this month'}</h2>
        <div className="flex gap-1.5" role="group" aria-label="Count meals for">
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
      <div role="img" aria-label={`Meals cooked. ${tally.map((t) => `${byId.get(t.memberId)?.display_name}: ${t.meals}`).join(', ') || 'None yet'}`} className="my-2.5 flex h-8 gap-0.5 overflow-hidden rounded-full bg-stone-100">
        {total === 0 ? (
          <span className="flex flex-1 items-center justify-center text-xs font-semibold text-stone-500">Nobody's logged cooking yet</span>
        ) : (
          tally.map((t, i) => {
            const m = byId.get(t.memberId)!
            return (
              <span
                key={t.memberId}
                className={`flex min-w-14 items-center gap-1.5 px-2 text-sm font-extrabold text-white ${i === tally.length - 1 && i > 0 ? 'flex-row-reverse' : ''}`}
                style={{ flexBasis: `${(t.meals / total) * 100}%`, flexGrow: 1, backgroundColor: m.color }}
              >
                <MemberAvatar member={m} size="sm" />
                {t.meals}
              </span>
            )
          })
        )}
      </div>
      <p className="text-xs text-stone-500">Cooking together counts for both. Delivery, eating out and leftovers don't count.</p>
      <ErrorText error={slots.error} />
    </Card>
  )
}
