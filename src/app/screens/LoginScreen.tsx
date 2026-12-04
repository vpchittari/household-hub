import { useState, type FormEvent } from 'react'
import { Button } from '../../ui/Button'
import { TextField } from '../../ui/TextField'
import { ErrorText } from '../../ui/ErrorText'
import { looksLikeCode, looksLikeEmail, sendLoginEmail, verifyLoginCode } from '../../core/auth/emailCode'

/**
 * Two steps on one screen: type your email, then type the code from the email.
 * After a successful code, AuthProvider sees the new session and the router
 * moves you on automatically.
 */
export function LoginScreen() {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function handleEmail(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await sendLoginEmail(email)
      setStep('code')
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  async function handleCode(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await verifyLoginCode(email, code)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <img src="/icon.svg" alt="" className="mb-6 size-14" />
      <h1 className="text-2xl font-bold">Household Hub</h1>

      {step === 'email' ? (
        <form onSubmit={handleEmail} className="mt-6 space-y-4">
          <p className="text-stone-600">Log in with your email. We'll send you a code.</p>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Button type="submit" className="w-full" busy={busy} disabled={!looksLikeEmail(email)}>
            Email me a code
          </Button>
        </form>
      ) : (
        <form onSubmit={handleCode} className="mt-6 space-y-4">
          <p className="text-stone-600">
            We sent a code to <strong>{email}</strong>. Type it below.
          </p>
          <TextField
            label="Code from the email"
            autoComplete="one-time-code"
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            hint="Using Safari? Tapping the link in the email works too."
            required
          />
          <Button type="submit" className="w-full" busy={busy} disabled={!looksLikeCode(code)}>
            Log in
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => {
              setStep('email')
              setCode('')
              setError(null)
            }}
          >
            Use a different email
          </Button>
        </form>
      )}
      <ErrorText error={error} />
    </main>
  )
}
