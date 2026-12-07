import type { ReactNode } from 'react'
import type { PlaceKey } from '../../core/kitchen/places'

/**
 * Little drawings of each place in the kitchen: a fridge, a freezer, a
 * pantry cupboard, a spice rack, a fruit bowl and a basket. All drawn on a
 * 64×64 grid with the same soft outline.
 */
const LINE = '#5b4a3f'
const common = { stroke: LINE, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

export function PlaceArt({ place, size = 56 }: { place: PlaceKey; size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      {ART[place]}
    </svg>
  )
}

const ART: Record<PlaceKey, ReactNode> = {
  fridge: (
    <g {...common}>
      <rect x="16" y="4" width="32" height="56" rx="7" fill="#e6f3fb" />
      <line x1="16" y1="24" x2="48" y2="24" />
      <line x1="21" y1="11" x2="21" y2="18" strokeWidth="3" />
      <line x1="21" y1="30" x2="21" y2="42" strokeWidth="3" />
      {/* A heart magnet and a little note. */}
      <path d="M36 33 c-2-3-6-1-4 2 l4 4 l4-4 c2-3-2-5-4-2 z" fill="#f59fb0" strokeWidth="1.5" />
      <rect x="31" y="43" width="11" height="9" rx="1.5" fill="#fff7c2" strokeWidth="1.5" transform="rotate(-6 36 47)" />
      <line x1="20" y1="60" x2="20" y2="62" />
      <line x1="44" y1="60" x2="44" y2="62" />
    </g>
  ),
  freezer: (
    <g {...common}>
      <rect x="8" y="18" width="48" height="38" rx="7" fill="#e9ecfb" />
      <rect x="6" y="12" width="52" height="10" rx="4" fill="#f5f6fe" />
      <line x1="26" y1="17" x2="38" y2="17" strokeWidth="3" />
      {/* Snowflake */}
      <g stroke="#6b8de3" strokeWidth="2.2">
        <line x1="32" y1="28" x2="32" y2="48" />
        <line x1="23.3" y1="33" x2="40.7" y2="43" />
        <line x1="23.3" y1="43" x2="40.7" y2="33" />
        <path d="M29 30 l3 3 l3-3 M29 46 l3-3 l3 3" fill="none" />
      </g>
    </g>
  ),
  pantry: (
    <g {...common}>
      <rect x="8" y="6" width="48" height="54" rx="5" fill="#f6dfb8" />
      <line x1="8" y1="25" x2="56" y2="25" />
      <line x1="8" y1="43" x2="56" y2="43" />
      {/* Jars and cans on the shelves */}
      <rect x="13" y="12" width="9" height="13" rx="2" fill="#fff" />
      <rect x="12" y="10" width="11" height="3" rx="1" fill="#e0883a" />
      <rect x="27" y="14" width="10" height="11" rx="1.5" fill="#f08c9a" />
      <rect x="41" y="11" width="9" height="14" rx="2" fill="#cfe6a8" />
      <rect x="13" y="31" width="10" height="12" rx="1.5" fill="#9fc7e8" />
      <rect x="27" y="29" width="8" height="14" rx="2" fill="#fff" />
      <rect x="26" y="27" width="10" height="3" rx="1" fill="#b8611f" />
      <rect x="40" y="33" width="11" height="10" rx="1.5" fill="#f3c74f" />
      <line x1="30" y1="51" x2="34" y2="51" strokeWidth="3" />
    </g>
  ),
  spices: (
    <g {...common}>
      <rect x="6" y="40" width="52" height="6" rx="2" fill="#d9a66b" />
      <line x1="10" y1="46" x2="10" y2="52" />
      <line x1="54" y1="46" x2="54" y2="52" />
      {[
        { x: 9, fill: '#d94b3a' },
        { x: 21, fill: '#f2b632' },
        { x: 33, fill: '#8a5a3b' },
        { x: 45, fill: '#7fae4a' },
      ].map((jar) => (
        <g key={jar.x}>
          <rect x={jar.x} y="22" width="10" height="18" rx="3" fill="#fffaf2" />
          <rect x={jar.x + 1.5} y="28" width="7" height="10" rx="1.5" fill={jar.fill} strokeWidth="1" />
          <rect x={jar.x - 0.5} y="17" width="11" height="6" rx="1.5" fill="#3a2b26" />
        </g>
      ))}
    </g>
  ),
  produce: (
    <g {...common}>
      {/* Banana, apple and carrot in a bowl */}
      <path d="M14 34 C18 20 34 16 44 22 C36 22 24 26 20 36 Z" fill="#f6d64a" />
      <circle cx="40" cy="31" r="9" fill="#e8504a" />
      <path d="M40 22 q1-5 5-6" fill="none" />
      <path d="M41 21 q5-4 8 0 q-4 3-8 0 z" fill="#7fae4a" strokeWidth="1.5" />
      <path d="M22 37 L33 20 L36 23 Z" fill="#f08a2c" />
      <path d="M33 20 l2-5 M34 21 l4-3" stroke="#5c9a3a" />
      <path d="M6 34 H58 C58 48 46 56 32 56 C18 56 6 48 6 34 Z" fill="#9fd0c0" />
      <path d="M14 42 H50" stroke="#fff" strokeWidth="2" opacity="0.7" />
    </g>
  ),
  other: (
    <g {...common}>
      <path d="M18 26 C18 10 46 10 46 26" fill="none" strokeWidth="3" />
      <path d="M8 26 H56 L50 56 H14 Z" fill="#e8c493" />
      <path d="M12 36 H52 M14 46 H50" />
      <path d="M22 26 L24 56 M32 26 V56 M42 26 L40 56" />
    </g>
  ),
}
