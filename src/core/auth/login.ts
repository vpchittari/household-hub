import { supabase } from '../../lib/supabase'

/**
 * Login is email + password.
 *
 * Why not an emailed link or code: Supabase only lets you change its emails
 * once your own email sender (SMTP) is connected, and an emailed link logs in
 * Safari, not the app on the iPhone Home Screen (they keep separate storage).
 * A password typed in the app works everywhere, and iPhone Keychain fills it in.
 * See docs/decisions/0003-login-with-password.md.
 */

export const MIN_PASSWORD_LENGTH = 8

export async function logIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password })
  if (error) throw error
}

/**
 * Creates the account. Returns `needsEmailConfirmation: true` when Supabase's
 * "Confirm email" setting is still on (then no one is logged in yet).
 * docs/setup.md, step 3, turns that setting off.
 */
export async function createAccount(email: string, password: string): Promise<{ needsEmailConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({ email: normalizeEmail(email), password })
  if (error) throw error
  return { needsEmailConfirmation: !data.session }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function looksLikeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

export function isLongEnough(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH
}
