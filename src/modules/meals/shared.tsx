import { format, isToday, isYesterday, parseISO } from 'date-fns'
import { useHousehold } from '../../core/household/HouseholdContext'
import { useHouseholdMembers } from '../../core/household/hooks'
import { useMealSlots } from '../../core/meals/hooks'
import { byPerson, itemsText, shiftDay, weekStart } from '../../core/meals/plan'
import type { MealItem, Member } from '../../lib/database.types'
import { MemberAvatar } from '../../ui/Avatars'

/**
 * Bits shared by the meal screens: the recent plan (12 weeks back, 4 ahead,
 * enough for Home, the log and "eaten most often"), avatars and day names.
 */
export function useRecentSlots() {
  const { household } = useHousehold()
  const monday = weekStart(new Date())
  return useMealSlots(household.id, shiftDay(monday, -84), shiftDay(monday, 27))
}

export function useMembers() {
  const { household } = useHousehold()
  const members = useHouseholdMembers(household.id)
  const people = (members.data ?? []).filter((m) => m.role === 'adult')
  return { people, byId: new Map(people.map((m) => [m.id, m])), error: members.error }
}

/** "Today", "Yesterday · Sun Dec 13", "Sat Dec 12". */
export function dayName(day: string, withDate = false) {
  const d = parseISO(day)
  if (isToday(d)) return withDate ? `Today · ${format(d, 'EEE MMM d')}` : 'Today'
  if (isYesterday(d)) return withDate ? `Yesterday · ${format(d, 'EEE MMM d')}` : 'Yesterday'
  return format(d, 'EEE MMM d')
}

/** Small overlapping pictures of the people who cooked (or a dashed "?" when nobody's said yet). */
export function Faces({ ids, byId, ask = false }: { ids: string[]; byId: Map<string, Member>; ask?: boolean }) {
  const people = ids.map((id) => byId.get(id)).filter((m): m is Member => !!m)
  if (people.length === 0)
    return ask ? (
      <span aria-label="Nobody yet" className="flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-stone-300 text-xs font-extrabold text-stone-400">
        ?
      </span>
    ) : null
  return (
    <span className="flex shrink-0 -space-x-1.5" aria-label={`Cooked by ${people.map((m) => m.display_name).join(' and ')}`}>
      {people.map((m) => (
        <span key={m.id} className="rounded-full ring-2 ring-white">
          <MemberAvatar member={m} size="sm" />
        </span>
      ))}
    </span>
  )
}

/** What's just for one person, e.g. "🦊 🥣 Cereal · 🐻 🍳 Eggs" (shared things are already on the main line). */
export function WhoEatsWhat({ items, byId }: { items: MealItem[]; byId: Map<string, Member> }) {
  return (
    <span className="block truncate text-xs text-stone-500">
      {byPerson(items)
        .filter((g) => g.for !== null)
        .map((g) => `${byId.get(g.for!)?.avatar || byId.get(g.for!)?.display_name || ''} ${itemsText(g.items)}`)
        .join(' · ')}
    </span>
  )
}
