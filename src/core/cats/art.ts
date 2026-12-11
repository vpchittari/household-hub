import type { TaskCare } from '../../lib/database.types'

/**
 * The household's own cat care pictures (src/assets/cat-art, made from the
 * icons they provided: background removed, 192 px WebP). Each kind of cat
 * care has one; litter boxes have a gray and a pink version, each with a
 * scoop (everyday) and a sponge (deep clean) picture.
 */
const files = import.meta.glob('../../assets/cat-art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export const CAT_ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1).replace(/\.webp$/, ''), url]),
)

export type CatArtName =
  | 'litter-gray'
  | 'litter-gray-clean'
  | 'litter-pink'
  | 'litter-pink-clean'
  | 'litter-auto'
  | 'fountain'
  | 'plates'
  | 'feeder'
  | 'nails'
  | 'teeth'
  | 'medicine'
  | 'litter-supply'
  | 'dry-food'
  | 'wet-food'

/** Which picture a piece of cat care gets, or null for none (then its emoji is used). */
export function careArtName(task: { care: TaskCare | null; title: string }): CatArtName | null {
  const t = task.title.toLowerCase()
  switch (task.care) {
    case 'scoop':
      return /pink/.test(t) ? 'litter-pink' : 'litter-gray'
    case 'litter':
      if (/auto|robot|litter[- ]?robot/.test(t)) return 'litter-auto'
      return /pink/.test(t) ? 'litter-pink-clean' : 'litter-gray-clean'
    case 'fountain':
    case 'plates':
    case 'feeder':
    case 'nails':
    case 'teeth':
      return task.care
    case 'dose':
    case 'reorder':
      return 'medicine'
    default:
      return null
  }
}

/** The picture's URL, if there is one. */
export function careArt(task: { care?: TaskCare | null; title: string }): string | null {
  const name = careArtName({ care: task.care ?? null, title: task.title })
  return name ? (CAT_ART[name] ?? null) : null
}
