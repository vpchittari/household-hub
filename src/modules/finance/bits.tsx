import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'

/** Today as 'YYYY-MM-DD' in the phone's own time. */
export const today = () => new Date().toLocaleDateString('en-CA')

/** "Jan 17" or "Wed Jan 6". */
export function shortDate(iso: string, weekday = false) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(weekday ? { weekday: 'short' } : {}) })
}

/** "in 5 days", "today", "2 days late". */
export function dueIn(days: number) {
  if (days === 0) return 'due today'
  if (days === 1) return 'due tomorrow'
  if (days > 1) return `in ${days} days`
  return days === -1 ? '1 day late' : `${-days} days late`
}

/** A progress bar: teal, amber when nearly there, rose when over. */
export function Bar({ share, tone, label }: { share: number; tone?: 'brand' | 'amber' | 'rose' | 'gold'; label: string }) {
  const t = tone ?? (share > 1 ? 'rose' : share >= 0.75 ? 'amber' : 'brand')
  const color = { brand: 'bg-brand-700', amber: 'bg-amber-500', rose: 'bg-rose-500', gold: 'bg-gradient-to-r from-amber-500 to-amber-400' }[t]
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(share, 1) * 100)} className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-stone-100">
      <div className={`h-full rounded-full transition-[width] duration-700 ${color}`} style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} />
    </div>
  )
}

/** "‹ Finance" back link with the screen's title and an optional action on the right. */
export function Header({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="pt-2">
      <div className="flex items-center justify-between">
        <Link to="/finance" className="-ml-1 inline-flex items-center text-sm font-semibold text-stone-500">
          <ChevronLeft aria-hidden className="size-4" /> Finance
        </Link>
        {right}
      </div>
      <h1 className="mt-1 text-2xl font-bold">{title}</h1>
    </div>
  )
}

/** A small rounded action button, used in lists ("Mark paid", "Edit"). */
export const pillButton = 'rounded-full border-[1.5px] border-brand-100 bg-white px-3 py-1 text-[13px] font-bold whitespace-nowrap text-brand-700 hover:bg-brand-50 disabled:opacity-50'
export const donePill = 'rounded-full bg-brand-50 px-3 py-1 text-[13px] font-bold whitespace-nowrap text-brand-800'

/** Section heading with an optional link. */
export function Section({ title, to, link }: { title: string; to?: string; link?: string }) {
  return (
    <div className="mx-1 mt-5 mb-1.5 flex items-center justify-between">
      <h2 className="text-[12.5px] font-extrabold tracking-wider text-stone-500 uppercase">{title}</h2>
      {to && (
        <Link to={to} className="text-sm font-bold text-brand-700">
          {link ?? 'All ›'}
        </Link>
      )}
    </div>
  )
}
