import { useState } from 'react'
import { useHousehold } from '../../core/household/HouseholdContext'
import { jarTotals, type JarTotal } from '../../core/finance/finance'
import { dollars, parseAmount, useFinance, useFinanceChange } from '../../core/finance/hooks'
import { supabase } from '../../lib/supabase'
import type { SavingsJar } from '../../lib/database.types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ErrorText } from '../../ui/ErrorText'
import { MoneyField } from '../../ui/MoneyField'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { Bar, Header, pillButton, shortDate, today } from './bits'
import { Jar } from './Jar'

const JAR_EMOJI = ['✈️', '🛟', '🐱', '🎁', '🏠', '🚗', '🏖️', '💍', '🎄', '💻', '📚', '🐶']
const AMOUNTS = [10, 20, 30, 50, 100]

/** What a jar says under it: how close to the goal, or when money last went in. */
export function jarNote(j: JarTotal) {
  if (j.goal) {
    if (j.total >= j.goal) return '🎉 Goal reached!'
    const pct = Math.round(j.share * 100)
    return pct >= 80 ? `${pct}% · almost there!` : `${pct}% · ${dollars(j.goal - j.total)} to go`
  }
  return j.lastMove ? `${dollars(Math.abs(Number(j.lastMove.amount)))} ${Number(j.lastMove.amount) > 0 ? 'added' : 'taken out'} ${shortDate(j.lastMove.moved_on)}` : 'no goal'
}

/**
 * Joint savings, split into jars. Its own account: putting money in a jar
 * doesn't change the joint checking estimate.
 */
export function SavingsScreen() {
  const { household } = useHousehold()
  const finance = useFinance(household.id)
  const [open, setOpen] = useState<{ kind: 'new' } | { kind: 'jar'; id: string } | null>(null)
  if (!finance.data) return <p className="py-10 text-center text-stone-500">Loading…</p>
  const { jars, total } = jarTotals(finance.data.jars, finance.data.moves)
  const current = open?.kind === 'jar' ? jars.find((j) => j.jar.id === open.id) : undefined

  return (
    <>
      <Header
        title="🫙 Joint savings"
        right={
          <button type="button" className={pillButton} onClick={() => setOpen({ kind: 'new' })}>
            ＋ New jar
          </button>
        }
      />
      <div className="flex items-center gap-3 rounded-3xl border border-amber-200 bg-amber-50 px-4 py-3">
        <span className="text-3xl">🏦</span>
        <div className="flex-1">
          <p className="text-xs font-extrabold tracking-wider text-stone-500">IN JOINT SAVINGS</p>
          <p className="text-[28px] font-extrabold" aria-label="In joint savings">
            {dollars(total)}
          </p>
        </div>
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-800">{jars.length ? `${jars.length} jar${jars.length === 1 ? '' : 's'}` : 'not checking'}</span>
      </div>

      {jars.length === 0 ? (
        <Card>
          <p className="text-stone-600">Make a jar for each thing you’re saving for, like a trip or an emergency fund, with a goal if you like. Then put money in as you save it.</p>
          <Button className="mt-3 w-full" onClick={() => setOpen({ kind: 'new' })}>
            ＋ Make your first jar
          </Button>
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-3" aria-label="Jars">
          {jars.map((j) => (
            <li key={j.jar.id}>
              <button type="button" onClick={() => setOpen({ kind: 'jar', id: j.jar.id })} className="w-full rounded-3xl bg-white p-3 text-center shadow-soft ring-1 ring-stone-900/5" aria-label={`${j.jar.name}: ${dollars(j.total)}${j.goal ? ` of ${dollars(j.goal)}` : ''}`}>
                <Jar fill={j.goal ? j.share : j.total > 0 ? 0.2 : 0} emoji={j.jar.emoji} />
                <p className="mt-1 font-bold">{j.jar.name}</p>
                <p className="text-sm">
                  <b>{dollars(j.total)}</b> <span className="text-stone-500">{j.goal ? `of ${dollars(j.goal)}` : 'no goal'}</span>
                </p>
                <Bar share={j.share} tone="gold" label={`${j.jar.name} saved`} />
                <p className="mt-1 text-xs text-stone-500">{jarNote(j)}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {jars.length > 0 && (
        <Button className="w-full" onClick={() => setOpen({ kind: 'jar', id: jars[0].jar.id })}>
          🪙 Put money in a jar
        </Button>
      )}
      <p className="mx-1 text-xs text-stone-500">Jars are how you split up what’s in joint savings. Putting money in doesn’t change the joint checking estimate.</p>

      {open?.kind === 'new' && <JarSettings jar={null} onClose={() => setOpen(null)} />}
      {current && <JarSheet jars={jars} start={current} onClose={() => setOpen(null)} />}
    </>
  )
}

/** Put money in a jar (or take some out), with the coin dropping in. */
function JarSheet({ jars, start, onClose }: { jars: JarTotal[]; start: JarTotal; onClose: () => void }) {
  const { household } = useHousehold()
  const [jarId, setJarId] = useState(start.jar.id)
  const [pick, setPick] = useState<number | 'other'>(30)
  const [otherText, setOtherText] = useState('')
  const [dropping, setDropping] = useState(false)
  const [added, setAdded] = useState<number | null>(null)
  const [settings, setSettings] = useState(false)
  const j = jars.find((x) => x.jar.id === jarId) ?? start
  const amount = pick === 'other' ? parseAmount(otherText) : pick
  const move = useFinanceChange(household.id, (amt: number) => supabase.from('finance_moves').insert({ household_id: household.id, account: 'savings', jar_id: j.jar.id, amount: amt, moved_on: today() }))
  // Shown total: moves to the new amount just as the coin lands, before the reload.
  const [shown, setShown] = useState<number | null>(null)
  const total = shown ?? j.total
  const fill = j.goal ? total / j.goal : total > 0 ? 0.2 : 0

  const put = (sign: 1 | -1) => {
    if (!amount || Number.isNaN(amount)) return
    const after = Math.round((total + sign * amount) * 100) / 100
    if (sign > 0) {
      setDropping(true)
      setTimeout(() => setShown(after), 650)
      setTimeout(() => setDropping(false), 1500)
    } else setShown(after)
    move.mutate(sign * amount, {
      onSuccess: () => setAdded(sign * amount),
      onError: () => {
        setShown(null)
        setDropping(false)
      },
    })
  }
  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm font-bold ${on ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-200 bg-white text-stone-600'}`

  if (settings) return <JarSettings jar={j.jar} onClose={() => setSettings(false)} />
  return (
    <Sheet title={`${j.jar.emoji ?? '🫙'} ${j.jar.name}`} onClose={onClose}>
      <div className="text-center">
        <Jar fill={fill} emoji={j.jar.emoji} size={150} dropping={dropping} />
        <p className="mt-1 text-[26px] font-extrabold" aria-live="polite">
          {dollars(total)} {j.goal && <span className="text-sm font-bold text-stone-500">of {dollars(j.goal)}</span>}
        </p>
        <Bar share={j.goal ? total / j.goal : 0} tone="gold" label="Saved" />
        <p className="mt-1.5 text-xs text-stone-500" role="status">
          {added !== null
            ? added > 0
              ? `🎉 ${dollars(added)} in!${j.goal && j.goal > total ? ` ${dollars(j.goal - total)} to go` : ''}`
              : `${dollars(-added)} taken out`
            : jarNote({ ...j, total, share: j.goal ? Math.min(1, total / j.goal) : 0 })}
        </p>
      </div>
      {jars.length > 1 && (
        <div>
          <p className="mb-1.5 text-sm font-semibold text-stone-700">Jar</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Jar">
            {jars.map((x) => (
              <button
                key={x.jar.id}
                type="button"
                aria-pressed={x.jar.id === jarId}
                onClick={() => {
                  setJarId(x.jar.id)
                  setShown(null)
                  setAdded(null)
                }}
                className={`shrink-0 rounded-2xl border px-3 py-1.5 text-sm font-bold ${x.jar.id === jarId ? 'border-2 border-brand-700 bg-brand-50 text-brand-700' : 'border-stone-200 bg-white text-stone-600'}`}
              >
                {x.jar.emoji} {x.jar.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <p className="mb-1.5 text-sm font-semibold text-stone-700">How much</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="How much">
          {AMOUNTS.map((a) => (
            <button key={a} type="button" aria-pressed={pick === a} className={chip(pick === a)} onClick={() => setPick(a)}>
              ${a}
            </button>
          ))}
          <button type="button" aria-pressed={pick === 'other'} className={chip(pick === 'other')} onClick={() => setPick('other')}>
            Other
          </button>
        </div>
      </div>
      {pick === 'other' && <MoneyField label="Amount" value={otherText} onChange={setOtherText} invalid={Number.isNaN(parseAmount(otherText))} />}
      <ErrorText error={move.error} />
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" disabled={!amount || Number.isNaN(amount) || amount > total || move.isPending} onClick={() => put(-1)}>
          Take out
        </Button>
        <Button className="flex-[2]" disabled={!amount || Number.isNaN(amount) || move.isPending} onClick={() => put(1)}>
          🪙 Put {amount && !Number.isNaN(amount) ? dollars(amount, amount % 1 !== 0) : ''} in
        </Button>
      </div>
      <button type="button" className="w-full text-center text-sm font-semibold text-stone-500" onClick={() => setSettings(true)}>
        Change the jar’s name or goal
      </button>
    </Sheet>
  )
}

function JarSettings({ jar, onClose }: { jar: SavingsJar | null; onClose: () => void }) {
  const { household } = useHousehold()
  const [name, setName] = useState(jar?.name ?? '')
  const [emoji, setEmoji] = useState(jar?.emoji ?? '✈️')
  const [goalText, setGoalText] = useState(jar?.goal ? String(jar.goal) : '')
  const goal = parseAmount(goalText)
  const row = { household_id: household.id, name: name.trim(), emoji, goal: goal || null }
  const save = useFinanceChange(household.id, () => (jar ? supabase.from('savings_jars').update(row).eq('id', jar.id) : supabase.from('savings_jars').insert(row)))
  const remove = useFinanceChange(household.id, () => supabase.from('savings_jars').delete().eq('id', jar!.id))
  return (
    <Sheet title={jar ? `${jar.name}: name and goal` : 'New jar'} onClose={onClose}>
      <TextField label="What it’s for" value={name} onChange={(e) => setName(e.target.value)} placeholder="Travel" />
      <div>
        <p className="mb-1.5 text-sm font-semibold text-stone-700">Picture</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Picture">
          {JAR_EMOJI.map((e) => (
            <button key={e} type="button" aria-pressed={emoji === e} onClick={() => setEmoji(e)} className={`size-11 rounded-2xl text-xl ${emoji === e ? 'bg-brand-100 ring-2 ring-brand-700' : 'bg-stone-100'}`}>
              {e}
            </button>
          ))}
        </div>
      </div>
      <MoneyField label="Goal (optional)" value={goalText} onChange={setGoalText} invalid={Number.isNaN(goal)} hint="Leave empty for no goal" />
      <ErrorText error={save.error ?? remove.error} />
      <Button className="w-full" busy={save.isPending} disabled={!name.trim() || Number.isNaN(goal)} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
        {jar ? 'Save' : 'Make the jar'}
      </Button>
      {jar && (
        <Button variant="ghost" className="w-full text-rose-700" onClick={() => confirm(`Remove the ${jar.name} jar and its history?`) && remove.mutate(undefined, { onSuccess: onClose })}>
          Remove this jar
        </Button>
      )}
    </Sheet>
  )
}
