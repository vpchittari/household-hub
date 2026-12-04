import { supabase } from '../../lib/supabase'

/**
 * Login is "email a one-time code":
 *   1. sendLoginEmail(email): Supabase emails a 6-digit code AND a magic link.
 *   2. verifyLoginCode(email, code): typing the code logs you in.
 *
 * Why a code and not only the link: on iPhone, an app added to the Home Screen
 * keeps its own storage, separate from Safari. Tapping the link in Mail logs
 * you in inside Safari, not inside the installed app. Typing the code works
 * in both. (The link still works if you're using the app in Safari.)
 */
export async function sendLoginEmail(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email: normalizeEmail(email),
    options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
  })
  if (error) throw error
}

export async function verifyLoginCode(email: string, code: string) {
  const { error } = await supabase.auth.verifyOtp({
    email: normalizeEmail(email),
    token: normalizeCode(code),
    type: 'email',
  })
  if (error) throw error
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** Keeps only digits, so "123 456" or a pasted "123-456" both work. */
export function normalizeCode(code: string): string {
  return code.replace(/\D/g, '')
}

export function looksLikeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

/** Supabase codes are 6 digits by default (configurable up to 10). */
export function looksLikeCode(code: string): boolean {
  return /^\d{6,10}$/.test(normalizeCode(code))
}
