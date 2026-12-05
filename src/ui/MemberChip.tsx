import type { Member } from '../lib/database.types'
import { MemberAvatar } from './Avatars'

/** A person's picture and name, used anywhere we show "who". */
export function MemberChip({ member }: { member: Pick<Member, 'display_name' | 'color' | 'avatar'> }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-stone-100 py-1 pr-3 pl-1 text-sm font-medium">
      <MemberAvatar member={member} size="sm" />
      {member.display_name}
    </span>
  )
}
