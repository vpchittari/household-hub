import { differenceInCalendarDays, parseISO } from 'date-fns'

/**
 * How fresh something is, from when it was bought and roughly how long it
 * keeps.
 *
 * - fresh: plenty of time left
 * - soon:  in the last fifth of its life (at least the last day, at most the
 *          last 30 days): use it soon
 * - old:   past how long it usually keeps: check it
 * - none:  we don't track it (no "keeps for")
 */
export type Freshness =
  | { kind: 'fresh'; age: number; daysLeft: number }
  | { kind: 'soon'; age: number; daysLeft: number }
  | { kind: 'old'; age: number; daysOver: number }
  | { kind: 'none'; age: number }

export function getFreshness(item: { bought_on: string; keeps_days: number | null }, now: Date): Freshness {
  const age = Math.max(0, differenceInCalendarDays(now, parseISO(item.bought_on)))
  if (!item.keeps_days) return { kind: 'none', age }
  const daysLeft = item.keeps_days - age
  if (daysLeft < 0) return { kind: 'old', age, daysOver: -daysLeft }
  const window = Math.min(30, Math.max(1, Math.round(item.keeps_days * 0.2)))
  return daysLeft <= window ? { kind: 'soon', age, daysLeft } : { kind: 'fresh', age, daysLeft }
}

/** "today", "3d", "2w", "5mo", "1y": short ages for tiles. */
export function shortAge(days: number): string {
  if (days === 0) return 'today'
  if (days < 14) return `${days}d`
  if (days < 60) return `${Math.floor(days / 7)}w`
  if (days < 365) return `${Math.floor(days / 30)}mo`
  return `${Math.floor(days / 365)}y`
}

/** A sentence for the item page. */
export function describeFreshness(f: Freshness): string {
  const bought = f.age === 0 ? 'Bought today' : f.age === 1 ? 'Bought yesterday' : `Bought ${f.age} days ago`
  switch (f.kind) {
    case 'old':
      return `${bought}. Past how long it usually keeps, so check it.`
    case 'soon':
      return `${bought}. ${f.daysLeft === 0 ? 'Use it today.' : f.daysLeft === 1 ? 'Use it by tomorrow.' : `Use within ${f.daysLeft} days.`}`
    case 'fresh':
      return `${bought}. Good for about ${f.daysLeft} more days.`
    case 'none':
      return `${bought}.`
  }
}

/** Oldest-first, so things to use soon come first. Items we don't track go last. */
export function freshnessRank(f: Freshness): number {
  switch (f.kind) {
    case 'old':
      return -1000 - f.daysOver
    case 'soon':
    case 'fresh':
      return f.daysLeft
    case 'none':
      return 100000
  }
}

/** A short label for lists: "Check it", "Use today", "3 days left". */
export function freshnessLabel(f: Freshness): string {
  switch (f.kind) {
    case 'old':
      return 'Check it'
    case 'soon':
    case 'fresh':
      return f.daysLeft === 0 ? 'Use today' : f.daysLeft === 1 ? 'Use by tomorrow' : `${f.daysLeft} days left`
    case 'none':
      return ''
  }
}

/** Needs attention: getting old or past it. */
export function needsUsing(f: Freshness): boolean {
  return f.kind === 'soon' || f.kind === 'old'
}
