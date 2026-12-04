import { useState, type FormEvent } from 'react'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { TextField } from '../../ui/TextField'
import { ErrorText } from '../../ui/ErrorText'
import { useCreateHousehold, useJoinHousehold } from '../../core/household/hooks'
import { signOut } from '../../core/auth/emailCode'

/**
 * Shown once, right after someone's first login.
 * The first person starts the household; the second joins with the invite
 * code shown on the first person's Settings screen.
 */
export function OnboardingScreen() {
  const [mode, setMode] = useState<'start' | 'join'>('start')
  const [displayName, setDisplayName] = useState('')
  const [householdName, setHouseholdName] = useState('Our home')
  const [inviteCode, setInviteCode] = useState('')
  const create = useCreateHousehold()
  const join = useJoinHousehold()
  const active = mode === 'start' ? create : join

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (mode === 'start') create.mutate({ householdName, displayName })
    else join.mutate({ inviteCode, displayName })
  }

  return (
    <main className="mx-auto max-w-md space-y-5 px-5 py-10">
      <h1 className="text-2xl font-bold">Welcome</h1>
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-stone-200 p-1">
        {(['start', 'join'] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`min-h-10 rounded-lg text-sm font-semibold ${mode === m ? 'bg-white shadow-sm' : 'text-stone-600'}`}
          >
            {m === 'start' ? 'Start a household' : 'Join with a code'}
          </button>
        ))}
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <TextField
            label="Your name"
            autoComplete="given-name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
            maxLength={40}
          />
          {mode === 'start' ? (
            <TextField
              label="Household name"
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              required
              maxLength={80}
            />
          ) : (
            <TextField
              label="Invite code"
              hint="Find it in Settings on the other person's phone."
              autoCapitalize="characters"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              required
              maxLength={12}
            />
          )}
          <Button type="submit" className="w-full" busy={active.isPending}>
            {mode === 'start' ? 'Start household' : 'Join household'}
          </Button>
          <ErrorText error={active.error} />
        </form>
      </Card>

      <Button variant="ghost" className="w-full" onClick={() => signOut()}>
        Log out
      </Button>
    </main>
  )
}
