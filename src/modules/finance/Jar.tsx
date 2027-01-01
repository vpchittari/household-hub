import { useId } from 'react'

const BODY = 'M22 34 h66 q8 0 8 8 v70 q0 12 -12 12 h-58 q-12 0 -12 -12 v-70 q0 -8 8 -8z'
const TOP = 36
const BOTTOM = 124

/**
 * A glass jar filled with gold coins up to `fill` (0–1): a lumpy pile on
 * top and rows of coin edges below. The jar's emoji sits on a round label.
 * The gold slides up when `fill` changes; `dropping` shows a coin falling in.
 */
export function Jar({ fill, emoji, size = 110, dropping = false }: { fill: number; emoji?: string | null; size?: number; dropping?: boolean }) {
  const clip = useId()
  const f = Math.max(0, Math.min(1, fill))
  // A little gold shows as soon as there's anything in the jar.
  const shown = f > 0 ? Math.max(f, 0.05) : 0
  const drop = (BOTTOM - TOP) * (1 - shown) + (shown ? 0 : 12)
  const lumps = Array.from({ length: 9 }, (_, i) => 10 + i * 11)
  const rows = Array.from({ length: 13 }, (_, r) => r)
  return (
    <svg width={size} height={(size * 130) / 110} viewBox="0 0 110 130" aria-hidden className="mx-auto block overflow-visible">
      <defs>
        <clipPath id={clip}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <rect x="30" y="18" width="50" height="14" rx="5" fill="#d6b98c" />
      <rect x="26" y="28" width="58" height="8" rx="4" fill="#c9a36b" />
      <rect x="42" y="21" width="26" height="3.5" rx="1.7" fill="#8a6a3e" />
      <g clipPath={`url(#${clip})`}>
        <rect width="110" height="130" className="fill-[#f3f8f7] dark:fill-[#243230]" />
        <g style={{ transform: `translateY(${drop}px)`, transition: 'transform 0.9s cubic-bezier(.3,1.4,.5,1)' }}>
          <rect x="0" y={TOP} width="110" height="130" fill="#f59e0b" />
          {rows.map((r) =>
            Array.from({ length: 9 }, (_, i) => (r % 2 ? 4 : 10) + i * 12).map((x) => (
              <ellipse key={`${r}-${x}`} cx={x} cy={TOP + 8 + r * 7} rx="5.5" ry="2.6" fill="#fbbf24" stroke="#d97706" strokeWidth=".8" opacity=".55" />
            )),
          )}
          {lumps.map((x, i) => (
            <ellipse key={x} cx={x} cy={TOP + (i % 2 ? 1.5 : -1)} rx="8" ry="5" fill="#fbbf24" stroke="#d97706" strokeWidth="1.4" />
          ))}
          {[14, 36, 58, 80].map((x) => (
            <ellipse key={x} cx={x} cy={TOP - 1} rx="3" ry="1.2" fill="#fef3c7" />
          ))}
        </g>
      </g>
      {/* The coin falls in front of the glass, so you see it land. */}
      {dropping && (
        <g className="animate-coin" style={{ ["--fall" as string]: `${TOP + drop - 14}px` }}>
          <circle cx="55" cy="6" r="8" fill="#fbbf24" stroke="#d97706" strokeWidth="2" />
          <text x="55" y="10" textAnchor="middle" fontSize="9" fontWeight="900" fill="#92400e">
            $
          </text>
        </g>
      )}
      <path d={BODY} fill="none" stroke="#a8a29e" strokeWidth="3" />
      <path d="M27 48 v40" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".75" />
      {emoji && (
        <>
          <circle cx="55" cy="70" r="15" fill="#fff" stroke="#e7e5e4" strokeWidth="1.5" opacity=".95" />
          <text x="55" y="77" textAnchor="middle" fontSize="18">
            {emoji}
          </text>
        </>
      )}
    </svg>
  )
}
