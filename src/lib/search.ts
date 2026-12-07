/**
 * Find things as you type: "clean pink" finds "Clean pink litter box",
 * "chick thi" finds "Chicken thighs".
 *
 * Every typed word must match the START of a word in the text. If that finds
 * nothing, it falls back to plain "contains" matching, so "itter" still finds
 * "litter". Results keep the order they were given in.
 */
export function searchByWords<T>(query: string, items: T[], textOf: (item: T) => string, limit = 6): T[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return items.slice(0, limit)

  const byWordStart = items.filter((item) => {
    const textWords = textOf(item).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    return words.every((w) => textWords.some((x) => x.startsWith(w)))
  })
  if (byWordStart.length > 0) return byWordStart.slice(0, limit)

  return items.filter((item) => words.every((w) => textOf(item).toLowerCase().includes(w))).slice(0, limit)
}
