import { useState, type FormEvent } from 'react'
import { Button } from '../../ui/Button'
import { TextField } from '../../ui/TextField'
import { ErrorText } from '../../ui/ErrorText'
import { MIN_PASSWORD_LENGTH, createAccount, isLongEnough, logIn, looksLikeEmail } from '../../core/auth/login'

/**
 * Log in, or create an account the first time. After success, AuthProvider
 * sees the new session and the router moves you on automatically.
 *
 * The autoComplete values matter on iPhone: "current-password" lets Keychain
 * fill a saved password; "new-password" makes it offer a strong one and save it.
 */
export function LoginScreen() {
  const [mode, setMode] = useState<'login' | 'create'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const canSubmit = looksLikeEmail(email) && (mode === 'login' ? password.length > 0 : isLongEnough(password))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (mode === 'login') {
        await logIn(email, password)
      } else {
        const { needsEmailConfirmation } = await createAccount(email, password)
        if (needsEmailConfirmation) {
          setNotice('Account created, but Supabase is waiting for an email confirmation. See docs/setup.md, step 3.')
        }
      }
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  function switchMode(next: 'login' | 'create') {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <img src="/icon.svg" alt="" className="mb-6 size-14" />
      <h1 className="text-2xl font-bold">Household Hub</h1>
      <p className="mt-1 text-stone-600">{mode === 'login' ? 'Log in to your household.' : 'Create your account.'}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <TextField
          label="Password"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={mode === 'create' ? `At least ${MIN_PASSWORD_LENGTH} characters. Your iPhone can suggest and save one.` : undefined}
          required
        />
        <Button type="submit" className="w-full" busy={busy} disabled={!canSubmit}>
          {mode === 'login' ? 'Log in' : 'Create account'}
        </Button>
      </form>
      <ErrorText error={error} />
      {notice && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{notice}</p>}

      <Button
        type="button"
        variant="ghost"
        className="mt-4 w-full"
        onClick={() => switchMode(mode === 'login' ? 'create' : 'login')}
      >
        {mode === 'login' ? 'First time here? Create an account' : 'Already have an account? Log in'}
      </Button>
    </main>
  )
}
