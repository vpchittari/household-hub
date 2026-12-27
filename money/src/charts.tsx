import { money } from './ui'

/**
 * The Overview's charts, drawn as plain SVG. One hue for magnitude (bars);
 * watched stores get fixed, colorblind-checked hues in order, and are
 * labelled at the line's end, so color is never the only clue. Hover any
 * mark for its exact value.
 */

const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#6a4ce2', '#ec4647']

/** Spending per month: bars, the selected month darker. Click a bar to pick that month. */
export function MonthBars({ months, selected, onPick }: { months: { key: string; label: string; amount: number }[]; selected: string | null; onPick: (key: string) => void }) {
  const W = 560
  const H = 170
  const top = 24
  const max = Math.max(100, ...months.map((m) => m.amount))
  const step = niceStep(max)
  const ceil = Math.ceil(max / step) * step
  const slot = (W - 50) / months.length
  const bar = Math.min(44, slot * 0.62)
  const y = (v: number) => top + H - (Math.max(0, v) / ceil) * H
  const grid = Array.from({ length: Math.round(ceil / step) + 1 }, (_, i) => i * step)
  return (
    <svg viewBox={`0 0 ${W} ${top + H + 28}`} className="w-full" role="img" aria-label={`Spending by month: ${months.map((m) => `${m.label} ${money(m.amount, false)}`).join(', ')}`}>
      {grid.map((g) => (
        <g key={g}>
          <line x1={44} x2={W} y1={y(g)} y2={y(g)} stroke="#f0ece6" />
          <text x={38} y={y(g) + 4} fontSize={10.5} fill="#a8a29e" textAnchor="end">
            {g >= 1000 ? `$${g / 1000}k` : `$${g}`}
          </text>
        </g>
      ))}
      {months.map((m, i) => {
        const x = 50 + i * slot + (slot - bar) / 2
        const on = m.key === selected
        const h = Math.max(0, top + H - y(m.amount))
        return (
          <g key={m.key} onClick={() => onPick(m.key)} className="cursor-pointer">
            <title>{`${m.label}: ${money(m.amount)}`}</title>
            <rect x={50 + i * slot} y={top} width={slot} height={H + 24} fill="transparent" />
            {h > 0 && <path d={`M${x} ${top + H} V${y(m.amount) + 4} q0 -4 4 -4 h${bar - 8} q4 0 4 4 V${top + H}Z`} fill={on ? '#0f766e' : '#99d5cc'} />}
            <text x={x + bar / 2} y={top + H + 17} fontSize={11.5} fill="#57534e" textAnchor="middle" fontWeight={on ? 800 : 500}>
              {m.label}
            </text>
            {on && (
              <text x={x + bar / 2} y={y(m.amount) - 7} fontSize={11.5} fill="#1c1917" textAnchor="middle" fontWeight={700}>
                {money(m.amount, false)}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** Categories as horizontal bars, biggest first. */
export function CategoryBars({ items, onPick, limit = 12 }: { items: { key: string; icon: string; amount: number }[]; onPick?: (key: string) => void; limit?: number }) {
  const plus = items.filter((i) => i.amount >= 0)
  const shown = [...plus.slice(0, limit), ...items.filter((i) => i.amount < 0)]
  const rest = plus.slice(limit)
  const max = Math.max(1, ...shown.map((i) => Math.abs(i.amount)))
  return (
    <ul className="space-y-1.5" aria-label="By category">
      {shown.map((i) => (
        <li key={i.key}>
          <button type="button" onClick={() => onPick?.(i.key)} className="grid w-full grid-cols-[140px_1fr_84px] items-center gap-2 text-left text-[13px] hover:bg-stone-50" title={`${i.key}: ${money(i.amount)}`}>
            <span className="truncate">
              <span aria-hidden>{i.icon}</span> {i.key}
            </span>
            <span className="h-3 rounded bg-stone-100">
              <span className={`block h-3 rounded ${i.amount < 0 ? 'bg-emerald-500' : 'bg-brand-700'}`} style={{ width: `${(Math.abs(i.amount) / max) * 100}%` }} />
            </span>
            <span className={`text-right font-bold ${i.amount < 0 ? 'text-emerald-700' : ''}`}>{money(i.amount)}</span>
          </button>
        </li>
      ))}
      {rest.length > 0 && <li className="text-xs text-stone-500">+ {rest.length} more · {money(rest.reduce((n, i) => n + i.amount, 0))}</li>}
      {items.length === 0 && <li className="text-sm text-stone-500">Nothing here yet.</li>}
    </ul>
  )
}

/** A few stores over the months, as lines labelled at their ends. */
export function StoreLines({ months, series }: { months: string[]; series: { name: string; values: number[] }[] }) {
  const W = 560
  const H = 120
  const top = 16
  const max = Math.max(50, ...series.flatMap((s) => s.values))
  const step = niceStep(max)
  const ceil = Math.ceil(max / step) * step
  const x = (i: number) => 56 + i * ((W - 150) / Math.max(1, months.length - 1))
  const y = (v: number) => top + H - (v / ceil) * H
  // Keep end labels apart.
  const ends = series.map((s, i) => ({ i, y: y(s.values.at(-1) ?? 0) })).sort((a, b) => a.y - b.y)
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 14) ends[k].y = ends[k - 1].y + 14
  const endY = new Map(ends.map((e) => [e.i, e.y]))
  return (
    <svg viewBox={`0 0 ${W} ${top + H + 26}`} className="w-full" role="img" aria-label={series.map((s) => `${s.name}: ${s.values.map((v, i) => `${months[i]} ${money(v, false)}`).join(', ')}`).join('. ')}>
      {[0, ceil / 2, ceil].map((g) => (
        <g key={g}>
          <line x1={50} x2={W - 100} y1={y(g)} y2={y(g)} stroke="#f0ece6" />
          <text x={44} y={y(g) + 4} fontSize={10.5} fill="#a8a29e" textAnchor="end">
            ${Math.round(g)}
          </text>
        </g>
      ))}
      {months.map((m, i) => (
        <text key={m} x={x(i)} y={top + H + 18} fontSize={11} fill="#57534e" textAnchor="middle">
          {m}
        </text>
      ))}
      {series.map((s, si) => {
        const c = SERIES[si % SERIES.length]
        return (
          <g key={s.name}>
            <polyline fill="none" stroke={c} strokeWidth={2} points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={c} stroke="#fff" strokeWidth={2}>
                <title>{`${s.name}, ${months[i]}: ${money(v)}`}</title>
              </circle>
            ))}
            <text x={x(s.values.length - 1) + 10} y={(endY.get(si) ?? 0) + 4} fontSize={12} fontWeight={700} fill="#1c1917">
              {s.name}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function niceStep(max: number) {
  const raw = max / 4
  const p = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? p * 10
}
