import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { env } from './env'

/**
 * The one Supabase client the whole app shares. Import it from here, never
 * create another.
 *
 * If the settings are missing, App shows a "setup needed" screen before
 * anything calls this client, so the placeholder values are never used.
 */
export const supabase = createClient<Database>(
  env.ok ? env.supabaseUrl : 'http://localhost:54321',
  env.ok ? env.supabaseKey : 'missing-key',
  {
    auth: {
      persistSession: true, // stay logged in on this phone
      autoRefreshToken: true,
      detectSessionInUrl: true, // finishes login if you ever arrive from an emailed link
    },
  },
)
