import { Link } from 'react-router-dom'
import { categoryOf } from '../../core/kitchen/foods'
import { getFreshness, shortAge, type Freshness } from '../../core/kitchen/freshness'
import { levelOf } from '../../core/kitchen/levels'
import type { FoodItem, FoodLevel } from '../../lib/database.types'

/** The item's icon: the one saved with it, else its food group's. */
export function foodIcon(item: Pick<FoodItem, 'icon' | 'category'>): string {
  return item.icon || categoryOf(item.category).icon
}

/** Colour for an age/freshness label. */
export function freshnessColor(f: Freshness): string {
  switch (f.kind) {
    case 'old':
      return 'bg-rose-100 text-rose-800'
    case 'soon':
      return 'bg-amber-100 text-amber-800'
    default:
      return 'bg-white/90 text-stone-600'
  }
}

/** A little bar showing how much is left: green full, amber half, rose low. */
export function LevelBar({ level, className = '' }: { level: FoodLevel; className?: string }) {
  const { fill, label } = levelOf(level)
  const color = level === 'full' ? 'bg-emerald-500' : level === 'half' ? 'bg-amber-400' : 'bg-rose-400'
  return (
    <span
      role="meter"
      aria-label="Amount left"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={fill * 100}
      aria-valuetext={label}
      className={`block h-1.5 overflow-hidden rounded-full bg-stone-200 ${className}`}
    >
      <span className={`block h-full rounded-full ${color}`} style={{ width: `${fill * 100}%` }} />
    </span>
  )
}

/** A square picture of the item (photo or emoji), or an emoji fallback. */
export function FoodPicture({ item, photoUrl, className = '' }: { item: FoodItem; photoUrl?: string; className?: string }) {
  return photoUrl ? (
    <img src={photoUrl} alt="" className={`size-full object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`flex size-full items-center justify-center text-4xl ${className}`}>
      {foodIcon(item)}
    </span>
  )
}

/** One item in a place's grid: picture, name, how much is left, ×2, age. */
export function FoodTile({ item, photoUrl, now }: { item: FoodItem; photoUrl?: string; now: Date }) {
  const fresh = getFreshness(item, now)
  const out = item.level === 'out'
  return (
    <Link
      to={`/kitchen/item/${item.id}`}
      className={`block overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-stone-900/5 transition-transform active:scale-95 ${out ? 'opacity-55 grayscale' : ''}`}
    >
      <span className="relative block aspect-square bg-stone-50">
        <FoodPicture item={item} photoUrl={photoUrl} />
        {item.count > 1 && !out && (
          <span className="absolute top-1.5 left-1.5 rounded-full bg-stone-900/75 px-1.5 text-xs font-bold text-white">×{item.count}</span>
        )}
        {!out && (
          <span className={`absolute top-1.5 right-1.5 rounded-full px-1.5 text-xs font-semibold ${freshnessColor(fresh)}`}>
            {fresh.kind === 'old' ? '⚠️ ' : ''}
            {shortAge(fresh.age)}
          </span>
        )}
      </span>
      <span className="block px-2 pt-1.5 pb-2">
        <span className="block truncate text-sm leading-tight font-semibold">{item.name}</span>
        {out ? <span className="block text-xs text-stone-500">Ran out</span> : <LevelBar level={item.level} className="mt-1.5" />}
      </span>
    </Link>
  )
}
