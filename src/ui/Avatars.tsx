import type { Member, Pet } from '../lib/database.types'
import { CatFace, isCatPattern } from './CatFace'

/** Emoji people can pick as their picture (Settings → You). */
export const MEMBER_AVATAR_CHOICES = [
  '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🦉', '🐧', '🐰', '🦄', '🐝', '🐢', '🦦', '🐙',
  '🌻', '🌸', '🍄', '🌈', '⭐', '🌙', '☀️', '🍓', '🍑', '🥑', '🍩', '🧁', '🎧', '🎨', '🪴', '👑',
]

/** A person's picture: their emoji on their colour, or their initial if they haven't picked one. */
export function MemberAvatar({ member, size = 'md' }: { member: Pick<Member, 'display_name' | 'color' | 'avatar'>; size?: 'sm' | 'md' | 'lg' }) {
  const box = { sm: 'size-6 text-sm', md: 'size-9 text-xl', lg: 'size-16 text-4xl' }[size]
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ${box}`}
      // A soft tint of the person's colour behind an emoji; solid colour behind an initial.
      style={{ backgroundColor: member.avatar ? `${member.color}26` : member.color }}
    >
      {member.avatar || member.display_name.slice(0, 1).toUpperCase()}
    </span>
  )
}

/** A pet's picture: a drawn cat face for a coat pattern, an emoji, or a plain cat. */
export function PetAvatar({ pet, size = 40 }: { pet: Pick<Pet, 'name' | 'avatar'>; size?: number }) {
  if (isCatPattern(pet.avatar)) return <CatFace pattern={pet.avatar} size={size} title={pet.name} />
  return (
    <span aria-hidden className="inline-flex items-center justify-center" style={{ width: size, height: size, fontSize: size * 0.75 }}>
      {pet.avatar || '🐈'}
    </span>
  )
}
