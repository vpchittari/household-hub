import { useId } from 'react'

/**
 * A small drawn cat face. Each coat pattern is a base colour plus patches,
 * clipped to the head and ears, so a tortie and a calico look like
 * themselves.
 *
 * To add a pattern: add an entry to PATTERNS (the key is what's saved in
 * pets.avatar) and, if it needs new patch shapes, a list of shapes below.
 */

type Pattern = {
  label: string
  base: string
  /** Each patch: [svg path, fill colour]. Drawn over the base, inside the head. */
  patches: [string, string][]
  eye: string
  /** Outline colour, so white cats don't vanish on a light background. */
  outline: string
  /** Inner ear colour. */
  ear: string
}

const ORANGE = '#e0883a'
const DEEP_ORANGE = '#b8611f'
const BLACK = '#2f2a28'
const WHITE = '#fffaf2'
const CREAM = '#f3e3cc'

export const PATTERNS = {
  tortie: {
    label: 'Tortie',
    base: '#3a2b26',
    patches: [
      ['M10 28 C14 20 22 18 26 24 C24 32 16 36 10 34 Z', ORANGE],
      ['M38 12 C44 10 50 14 50 20 C46 24 40 22 38 18 Z', DEEP_ORANGE],
      ['M36 40 C42 36 52 38 54 44 C50 50 40 50 36 46 Z', ORANGE],
      ['M22 44 C26 42 30 46 28 50 C24 52 20 50 22 44 Z', DEEP_ORANGE],
      ['M30 20 C33 18 36 21 34 24 C31 25 29 23 30 20 Z', ORANGE],
    ],
    eye: '#e9b72f',
    outline: '#2a201c',
    ear: '#7a4b3a',
  },
  calico: {
    label: 'Calico',
    base: WHITE,
    patches: [
      ['M2 2 L30 2 C33 14 30 26 18 32 C10 33 4 28 2 22 Z', ORANGE],
      ['M36 2 L62 2 L62 32 C52 33 42 29 37 20 C35 12 35 6 36 2 Z', BLACK],
      ['M41 40 C47 37 55 40 56 47 C52 53 43 52 40 46 Z', ORANGE],
      ['M12 44 C15 42 19 44 18 48 C15 50 12 48 12 44 Z', BLACK],
    ],
    eye: '#7fae4a',
    outline: '#d9c9b4',
    ear: '#f2b8b0',
  },
  orange: {
    label: 'Orange tabby',
    base: '#f0a24f',
    patches: [
      ['M28 18 h3 v8 h-3 Z', DEEP_ORANGE],
      ['M33 18 h3 v8 h-3 Z', DEEP_ORANGE],
      ['M12 32 h8 v3 h-8 Z', DEEP_ORANGE],
      ['M44 32 h8 v3 h-8 Z', DEEP_ORANGE],
    ],
    eye: '#9bbf3a',
    outline: '#c9772c',
    ear: '#f6c2a0',
  },
  black: { label: 'Black', base: BLACK, patches: [], eye: '#d9c22c', outline: '#1d1918', ear: '#5a4a46' },
  gray: {
    label: 'Gray tabby',
    base: '#9ea3a8',
    patches: [
      ['M28 18 h3 v8 h-3 Z', '#6f757b'],
      ['M33 18 h3 v8 h-3 Z', '#6f757b'],
    ],
    eye: '#d0b23a',
    outline: '#6f757b',
    ear: '#e2b9b4',
  },
  white: { label: 'White', base: WHITE, patches: [], eye: '#5aa0d8', outline: '#d9c9b4', ear: '#f2b8b0' },
  tuxedo: {
    label: 'Tuxedo',
    base: BLACK,
    patches: [['M20 54 C20 42 26 36 32 36 C38 36 44 42 44 54 Z', WHITE]],
    eye: '#d9c22c',
    outline: '#1d1918',
    ear: '#5a4a46',
  },
  siamese: {
    label: 'Siamese',
    base: CREAM,
    patches: [
      ['M20 50 C20 40 26 34 32 34 C38 34 44 40 44 50 Z', '#7a5a48'],
      ['M8 4 L22 16 L10 28 Z', '#7a5a48'],
      ['M56 4 L42 16 L54 28 Z', '#7a5a48'],
    ],
    eye: '#4a90d9',
    outline: '#b89c80',
    ear: '#c98f7c',
  },
} satisfies Record<string, Pattern>

export type PatternKey = keyof typeof PATTERNS

export function isCatPattern(value: string | null | undefined): value is PatternKey {
  return !!value && value in PATTERNS
}

const HEAD = 'M32 18 C46 18 54 27 54 37 C54 48 44 55 32 55 C20 55 10 48 10 37 C10 27 18 18 32 18 Z'
const LEFT_EAR = 'M12 30 L14 7 L29 19 Z'
const RIGHT_EAR = 'M52 30 L50 7 L35 19 Z'

export function CatFace({ pattern, size = 40, title }: { pattern: PatternKey; size?: number; title?: string }) {
  const p: Pattern = PATTERNS[pattern]
  const clipId = useId()
  return (
    <svg viewBox="0 0 64 60" width={size} height={size} role="img" aria-label={title ?? `${p.label} cat`}>
      <defs>
        <clipPath id={clipId}>
          <path d={HEAD} />
          <path d={LEFT_EAR} />
          <path d={RIGHT_EAR} />
        </clipPath>
      </defs>
      {/* Ears and head in the base colour, then the coat patches clipped inside. */}
      <g stroke={p.outline} strokeWidth="1.5" strokeLinejoin="round">
        <path d={LEFT_EAR} fill={p.base} />
        <path d={RIGHT_EAR} fill={p.base} />
        <path d={HEAD} fill={p.base} />
      </g>
      <g clipPath={`url(#${clipId})`}>
        {p.patches.map(([d, fill], i) => (
          <path key={i} d={d} fill={fill} />
        ))}
      </g>
      <path d="M16 26 L17 13 L25 20 Z" fill={p.ear} opacity="0.8" />
      <path d="M48 26 L47 13 L39 20 Z" fill={p.ear} opacity="0.8" />
      <path d={HEAD} fill="none" stroke={p.outline} strokeWidth="1.5" />
      {/* Eyes with a glint, pink nose, little "w" mouth, rosy cheeks. */}
      <ellipse cx="23" cy="36" rx="4" ry="4.6" fill={p.eye} />
      <ellipse cx="41" cy="36" rx="4" ry="4.6" fill={p.eye} />
      <ellipse cx="23" cy="36.5" rx="1.6" ry="3.6" fill="#1b1716" />
      <ellipse cx="41" cy="36.5" rx="1.6" ry="3.6" fill="#1b1716" />
      <circle cx="24.4" cy="34.2" r="1.1" fill="#fff" />
      <circle cx="42.4" cy="34.2" r="1.1" fill="#fff" />
      <path d="M30 42.5 h4 l-2 2.4 Z" fill="#f08c9a" />
      <path
        d="M28.5 46 q1.75 1.8 3.5 0 q1.75 1.8 3.5 0"
        fill="none"
        stroke={p.base === BLACK || p.base === '#3a2b26' ? '#cfc4c0' : '#5a4642'}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <circle cx="17" cy="44" r="3" fill="#f59fb0" opacity="0.35" />
      <circle cx="47" cy="44" r="3" fill="#f59fb0" opacity="0.35" />
    </svg>
  )
}
