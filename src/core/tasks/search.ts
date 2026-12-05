/**
 * Finds chores as you type: "clean pink" finds "Clean pink litter box".
 *
 * Every typed word must match the START of a word in the title ("pi" matches
 * "pink", "box" matches "box"). If that finds nothing, it falls back to plain
 * "contains" matching, so "itter" still finds "litter".
 * Results keep the order they were given in (pass them most-urgent-first).
 */
export function searchTasks<T extends { title: string }>(query: string, tasks: T[], limit = 6): T[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return tasks.slice(0, limit)

  const titleWords = (t: T) => t.title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const byWordStart = tasks.filter((t) => {
    const tw = titleWords(t)
    return words.every((w) => tw.some((x) => x.startsWith(w)))
  })
  if (byWordStart.length > 0) return byWordStart.slice(0, limit)

  return tasks.filter((t) => words.every((w) => t.title.toLowerCase().includes(w))).slice(0, limit)
}
