import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { env } from '../../src/lib/env'
import { supabase } from '../../src/lib/supabase'
import { Centered, MoneyProvider, useMoney } from './data'
import { button, field } from './ui'
import { Overview } from './screens/Overview'
import { Transactions, type TxFilter } from './screens/Transactions'
import { StoresScreen } from './screens/Stores'
import { TagsScreen } from './screens/Tags'
import { ImportScreen } from './screens/Import'
import { UploadScreen } from './screens/Upload'
import { OwedScreen } from './screens/Owed'

/** The Money app: log in with your Household Hub account, then the screens. */
export function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!env.ok) return <Centered>Missing {env.missing.join(' and ')}. Put them in .env.local in the household-hub folder (see docs/money.md), then run npm run money again.</Centered>
  if (session === undefined) return <Centered>Opening…</Centered>
  if (!session) return <Login />
  return (
    <MoneyProvider session={session}>
      <Shell />
    </MoneyProvider>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setProblem(error ? 'That email and password didn’t work.' : null)
  }
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 shadow-soft">
        <h1 className="text-2xl font-extrabold">💸 Money</h1>
        <p className="text-sm text-stone-500">Log in with your Household Hub account. Your transactions stay on this Mac.</p>
        <label className="block text-sm font-bold text-stone-700">
          Email
          <input className={`${field} mt-1 w-full`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </label>
        <label className="block text-sm font-bold text-stone-700">
          Password
          <input className={`${field} mt-1 w-full`} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {problem && <p className="text-sm text-rose-700">{problem}</p>}
        <button className={`${button} w-full`}>Log in</button>
      </form>
    </div>
  )
}

export type Screen = 'overview' | 'transactions' | 'sort' | 'stores' | 'tags' | 'owed' | 'import' | 'upload'
export type Go = (screen: Screen, filter?: TxFilter) => void

const NAV: [Screen, string][] = [
  ['overview', '📊 Overview'],
  ['transactions', '🧾 Transactions'],
  ['sort', '❓ To sort'],
  ['stores', '🏬 Stores'],
  ['tags', '🏷️ Tags'],
  ['owed', '🤝 Owed to me'],
  ['import', '📥 Import'],
  ['upload', '⬆️ Upload'],
]

function Shell() {
  const { me, rows } = useMoney()
  const fromHash = () => (NAV.find(([k]) => `#${k}` === location.hash)?.[0] ?? (rows.length ? 'overview' : 'import')) as Screen
  const [screen, setScreen] = useState<Screen>(fromHash)
  const [filter, setFilter] = useState<TxFilter>({})
  useEffect(() => {
    const onHash = () => setScreen(fromHash())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  })
  const go: Go = (s, f) => {
    setFilter(f ?? {})
    setScreen(s)
    history.replaceState(null, '', `#${s}`)
    scrollTo(0, 0)
  }
  const toSort = rows.filter((r) => r.category === null).length

  return (
    <div className="flex min-h-screen">
      <nav aria-label="Money" className="sticky top-0 h-screen w-52 shrink-0 border-r border-stone-200 bg-[#f3efe8] px-3 py-5">
        <p className="px-2 text-[17px] font-extrabold">
          💸 Money
          <span className="block text-xs font-semibold text-stone-500">on this Mac only · {me.display_name}</span>
        </p>
        <ul className="mt-5 space-y-0.5">
          {NAV.map(([key, label]) => (
            <li key={key}>
              <button
                type="button"
                aria-current={screen === key ? 'page' : undefined}
                onClick={() => go(key)}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left font-semibold ${screen === key ? 'bg-white text-brand-700 shadow-sm' : 'text-stone-700 hover:bg-white/60'}`}
              >
                {label}
                {key === 'sort' && toSort > 0 && <span className="rounded-full bg-amber-500 px-2 text-[11px] font-extrabold text-white">{toSort}</span>}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => supabase.auth.signOut()} className="absolute bottom-5 left-5 text-xs font-semibold text-stone-500 underline">
          Log out
        </button>
      </nav>
      <main className="min-w-0 flex-1 px-7 py-6">
        {screen === 'overview' && <Overview go={go} />}
        {screen === 'transactions' && <Transactions key={JSON.stringify(filter)} initial={filter} />}
        {screen === 'sort' && <Transactions sorting initial={{}} />}
        {screen === 'stores' && <StoresScreen />}
        {screen === 'tags' && <TagsScreen />}
        {screen === 'owed' && <OwedScreen go={go} />}
        {screen === 'import' && <ImportScreen go={go} />}
        {screen === 'upload' && <UploadScreen go={go} />}
      </main>
    </div>
  )
}
