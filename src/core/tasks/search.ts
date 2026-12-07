import { searchByWords } from '../../lib/search'

/**
 * Finds chores as you type: "clean pink" finds "Clean pink litter box".
 * Matching rules are in lib/search.ts. Pass tasks most-urgent-first; results
 * keep that order.
 */
export function searchTasks<T extends { title: string }>(query: string, tasks: T[], limit = 6): T[] {
  return searchByWords(query, tasks, (t) => t.title, limit)
}
