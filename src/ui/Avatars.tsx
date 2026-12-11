import { useProfilePhotoUrl } from '../core/household/photos'
import type { Member, Pet } from '../lib/database.types'
import { CatFace, isCatPattern } from './CatFace'

/** Emoji people can pick as their picture (Settings → You). */
export const MEMBER_AVATAR_CHOICES = [
  '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🦉', '🐧', '🐰', '🦄', '🐝', '🐢', '🦦', '🐙',
  '🌻', '🌸', '🍄', '🌈', '⭐', '🌙', '☀️', '🍓', '🍑', '🥑', '🍩', '🧁', '🎧', '🎨', '🪴', '👑',
]

type MemberLike = Pick<Member, 'display_name' | 'color' | 'avatar'> & { photo_path?: string | null }
type PetLike = Pick<Pet, 'name' | 'avatar'> & { photo_path?: string | null }

/**
 * A person's picture: their photo if they've added one, else their emoji on
 * their colour, else their initial. (The emoji shows while the photo loads.)
 */
export function MemberAvatar({ member, size = 'md' }: { member: MemberLike; size?: 'sm' | 'md' | 'lg' }) {
  const photo = useProfilePhotoUrl(member.photo_path)
  const box = { sm: 'size-6 text-sm', md: 'size-9 text-xl', lg: 'size-16 text-4xl' }[size]
  if (photo) {
    return <img src={photo} alt="" aria-hidden className={`inline-block shrink-0 rounded-full object-cover ${box}`} style={{ boxShadow: `0 0 0 2px ${member.color}` }} />
  }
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

/** A pet's picture: their photo, a drawn cat face for a coat pattern, an emoji, or a plain cat. */
export function PetAvatar({ pet, size = 40 }: { pet: PetLike; size?: number }) {
  const photo = useProfilePhotoUrl(pet.photo_path)
  if (photo) return <img src={photo} alt="" aria-hidden title={pet.name} className="inline-block shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  if (isCatPattern(pet.avatar)) return <CatFace pattern={pet.avatar} size={size} title={pet.name} />
  return (
    <span aria-hidden className="inline-flex items-center justify-center" style={{ width: size, height: size, fontSize: size * 0.75 }}>
      {pet.avatar || '🐈'}
    </span>
  )
}
