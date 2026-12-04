/**
 * Reads the two Supabase settings from the environment (.env.local locally,
 * Cloudflare build variables in production). Vite only exposes variables that
 * start with VITE_ to the browser.
 *
 * Kept as a pure function so it can be tested without a real environment.
 */
export type EnvResult =
  | { ok: true; supabaseUrl: string; supabaseKey: string }
  | { ok: false; missing: string[] }

export function readEnv(source: Record<string, string | undefined>): EnvResult {
  const supabaseUrl = source.VITE_SUPABASE_URL?.trim() ?? ''
  const supabaseKey = source.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
  const missing: string[] = []
  if (!/^https?:\/\//.test(supabaseUrl)) missing.push('VITE_SUPABASE_URL')
  if (!supabaseKey) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY')
  return missing.length ? { ok: false, missing } : { ok: true, supabaseUrl, supabaseKey }
}

export const env = readEnv(import.meta.env)
