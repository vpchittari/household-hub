import type { Member } from '../lib/database.types'

/** A person's name with their colour, used anywhere we show "who". */
export function MemberChip({ member }: { member: Pick<Member, 'display_name' | 'color'> }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-stone-100 py-1 pr-3 pl-1 text-sm font-medium">
      <span
        aria-hidden
        className="flex size-6 items-center justify-center rounded-full text-xs font-bold text-white"
        style={{ backgroundColor: member.color }}
      >
        {member.display_name.slice(0, 1).toUpperCase()}
      </span>
      {member.display_name}
    </span>
  )
}
