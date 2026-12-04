/**
 * Turns anything thrown into readable text.
 *
 * Supabase database errors are plain objects ({ message, details, hint, code }),
 * not Error instances, so String(error) would print "[object Object]".
 */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object') {
    const e = error as { message?: unknown; details?: unknown; hint?: unknown; code?: unknown }
    if (typeof e.message === 'string') {
      const parts = [e.message, e.details, e.hint].filter((p): p is string => typeof p === 'string' && p.length > 0)
      return parts.join(' · ') + (typeof e.code === 'string' && e.code ? ` (code ${e.code})` : '')
    }
    try {
      return JSON.stringify(error)
    } catch {
      // fall through
    }
  }
  return String(error)
}
