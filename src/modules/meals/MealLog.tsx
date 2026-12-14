import { useState } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { ChevronLeft } from 'lucide-react'
import { dollars, isEmpty, hasPersonal, KINDS, money, shiftDay, SLOTS, slotSummary, ymd } from '../../core/meals/plan'
import type { MealSlot } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { chip, SlotSheet } from './SlotSheet'
import { dayName, Faces, useMembers, useRecentSlots, WhoEatsWhat } from './shared'

/** What a dinner was, as one picture for the 7-day strip. */
function dinnerIcon(s: MealSlot | undefined): string {
  if (isEmpty(s)) return '·'
  if (s!.kind !== 'meal') return KINDS[s!.kind].icon
  return s!.items.every((i) => i.prep) ? KINDS.leftovers.icon : '🍳'
}

/**
 * /kitchen/meals/log: the last 7 dinners at a glance, then what we ate,
 * day by day, with who cooked or paid. Filter by person; tap a meal to fix it.
 */
export function MealLog() {
  const slots = useRecentSlots()
  const { people, byId } = useMembers()
  const [who, setWho] = useState<string | null>(null)
  const [weeks, setWeeks] = useState(4)
  const [open, setOpen] = useState<MealSlot | null>(null)
  const today = ymd(new Date())
  const from = shiftDay(today, -7 * weeks + 1)

  const involves = (s: MealSlot) => !who || s.cooked_by.includes(who) || s.paid_by === who || s.items.some((i) => i.for === who)
  const past = (slots.data ?? []).filter((s) => s.day <= today && s.day >= from && !isEmpty(s) && involves(s))
  const days = [...new Set(past.map((s) => s.day))].sort().reverse()
  const strip = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6))
  const dinner = (day: string) => (slots.data ?? []).find((s) => s.day === day && s.slot === 'dinner')
  const order = (s: MealSlot) => SLOTS.findIndex((x) => x.key === s.slot)

  return (
    <>
      <Link to="/kitchen/meals" className="inline-flex items-center pt-2 text-sm font-semibold text-brand-700">
        <ChevronLeft aria-hidden className="size-4" /> Meals
      </Link>
      <h1 className="text-2xl font-bold">Meal log 📋</h1>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Show meals for">
        <button type="button" aria-pressed={who === null} onClick={() => setWho(null)} className={chip(who === null)}>
          Everyone
        </button>
        {people.map((m) => (
          <button key={m.id} type="button" aria-pressed={who === m.id} onClick={() => setWho(m.id)} className={chip(who === m.id)}>
            <MemberAvatar member={m} size="sm" /> {m.display_name}
          </button>
        ))}
      </div>

      <Card>
        <h2 className="text-sm font-bold">Last 7 days</h2>
        <ol className="mt-2 grid grid-cols-7 gap-1" aria-label="Dinners, last 7 days">
          {strip.map((d) => (
            <li key={d} aria-label={`${format(parseISO(d), 'EEEE')}: ${isEmpty(dinner(d)) ? 'nothing logged' : slotSummary(dinner(d))}`} className={`rounded-xl py-1.5 text-center text-[11px] font-bold ${d === today ? 'bg-brand-50 text-brand-800' : 'bg-stone-50 text-stone-500'}`}>
              <span aria-hidden className="block text-base leading-6">
                {dinnerIcon(dinner(d))}
              </span>
              {format(parseISO(d), 'EEEEEE')}
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-stone-500">Dinners: 🍳 cooked · ♻️ leftovers · 🛵 delivery · 🍽️ out</p>
      </Card>

      <ErrorText error={slots.error} />
      {slots.isSuccess && days.length === 0 && <p className="px-1 text-sm text-stone-500">Nothing logged yet. Plan meals in Kitchen → Meals and say who cooked.</p>}
      {days.map((day) => (
        <section key={day} aria-label={dayName(day, true)} className="space-y-1.5">
          <h2 className="px-1 text-sm font-bold tracking-wide text-stone-500 uppercase">{dayName(day, true)}</h2>
          <ul className="divide-y divide-stone-100 rounded-3xl bg-white px-3 shadow-soft ring-1 ring-stone-900/5">
            {past
              .filter((s) => s.day === day)
              .sort((a, b) => order(a) - order(b))
              .map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setOpen(s)} className="flex w-full items-center gap-2 py-2.5 text-left text-sm">
                    <span className="w-14 shrink-0 text-[11px] font-bold text-stone-400 uppercase">{SLOTS[order(s)].short}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {slotSummary(s, true)}
                        {money(s.cost) != null && <b> · {dollars(money(s.cost)!)}</b>}
                      </span>
                      {hasPersonal(s) && <WhoEatsWhat items={s.items} byId={byId} />}
                    </span>
                    {s.kind === 'delivery' || s.kind === 'out' ? (
                      <span className="shrink-0 text-xs text-stone-500">{s.split ? 'split' : s.paid_by ? `${byId.get(s.paid_by)?.display_name ?? ''} paid` : ''}</span>
                    ) : (
                      <Faces ids={s.cooked_by} byId={byId} />
                    )}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
      {weeks < 12 && days.length > 0 && (
        <button type="button" onClick={() => setWeeks(weeks + 4)} className="block w-full py-2 text-center text-sm font-semibold text-brand-700">
          Show 4 more weeks
        </button>
      )}
      {open && <SlotSheet day={open.day} slot={open.slot} current={open} onClose={() => setOpen(null)} />}
    </>
  )
}
