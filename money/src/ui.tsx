import type { ReactNode } from 'react'
import { format, parseISO } from 'date-fns'

/** Small shared pieces for the Money screens. */

export const money = (n: number, cents = true) =>
  (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })

/** 'YYYY-MM' → "November 2026" (or "Nov" short). */
export const monthName = (m: string, short = false) => format(parseISO(`${m}-01`), short ? 'MMM' : 'MMMM yyyy')
export const dayName = (d: string) => format(parseISO(d), 'MMM d')

export const Card = ({ title, children, className = '', right }: { title?: string; children: ReactNode; className?: string; right?: ReactNode }) => (
  <section className={`rounded-2xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5 ${className}`} aria-label={title}>
    {title && (
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-extrabold tracking-wider text-stone-500 uppercase">{title}</h2>
        {right}
      </div>
    )}
    {children}
  </section>
)

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl bg-stone-200/70 p-0.5">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`rounded-[10px] px-3 py-1.5 text-sm font-bold ${value === v ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export const Pill = ({ children, tone = 'stone' }: { children: ReactNode; tone?: 'stone' | 'violet' | 'amber' | 'teal' }) => {
  const tones = { stone: 'bg-stone-100 text-stone-600', violet: 'bg-violet-100 text-violet-800', amber: 'bg-amber-100 text-amber-800', teal: 'bg-brand-50 text-brand-800' }
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11.5px] font-extrabold whitespace-nowrap ${tones[tone]}`}>{children}</span>
}

export const button = 'rounded-xl bg-brand-700 px-4 py-2.5 font-extrabold text-white hover:bg-brand-800 disabled:opacity-50'
export const ghostButton = 'rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold text-brand-700 hover:bg-stone-50 disabled:opacity-50'
export const field = 'rounded-xl border border-stone-300 bg-white px-3 py-2 text-[15px] focus:border-brand-600 focus:outline-none'
