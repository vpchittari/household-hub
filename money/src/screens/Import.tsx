import { useRef, useState, type DragEvent } from 'react'
import { categoryOf } from '../../../src/core/money/categories'
import { cardDigits, readStatement, type Statement } from '../../../src/core/money/csv'
import { sortAll, sortTx, sum } from '../../../src/core/money/sort'
import type { Go } from '../App'
import { useMoney } from '../data'
import { readBackup, rememberCard, rememberedCard, type Backup } from '../local'
import { button, Card, dayName, ghostButton, money, Pill } from '../ui'

type Pending = { name: string; text: string; account: string; statement?: Statement; problem?: string }

const CHASE_CARDS = ['Prime', 'Reserve', 'Sapphire']

/**
 * Import statements (CSV files from Chase, Amex and the bank). Files are read
 * here, on this Mac; lines already imported are skipped, so overlapping
 * files are fine. Also: back up and restore.
 */
export function ImportScreen({ go }: { go: Go }) {
  const { txs, addTxs, replaceAll, stores } = useMoney()
  const [pending, setPending] = useState<Pending[]>([])
  const [result, setResult] = useState<{ added: number; noted: number; memos: number; sorted: number; toSort: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const restore = useRef<HTMLInputElement>(null)
  const have = new Set(txs.map((t) => t.id))

  const read = (p: Omit<Pending, 'statement' | 'problem'>): Pending => {
    try {
      return { ...p, statement: readStatement(p.text, p.name, p.account) }
    } catch (e) {
      return { ...p, problem: e instanceof Error ? e.message : String(e) }
    }
  }
  const addFiles = async (files: FileList | File[]) => {
    setResult(null)
    const list = await Promise.all(
      [...files].map(async (f) => read({ name: f.name, text: await f.text(), account: rememberedCard(cardDigits(f.name)) ?? '' })),
    )
    setPending((p) => [...p, ...list])
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    void addFiles(e.dataTransfer.files)
  }

  const ready = pending.filter((p) => p.statement && (p.statement.format !== 'chase' || p.account))
  const incoming = ready.flatMap((p) => p.statement!.txs).filter((t, i, all) => !have.has(t.id) && all.findIndex((x) => x.id === t.id) === i)
  const needCard = pending.some((p) => p.statement?.format === 'chase' && !p.account)
  // Lines already here whose file now has a different memo (downloaded again after writing what each purchase was).
  const memoOf = new Map(txs.map((t) => [t.id, t.memo]))
  const newMemos = ready.flatMap((p) => p.statement!.txs).filter((t, i, all) => have.has(t.id) && t.memo && t.memo !== memoOf.get(t.id) && all.findIndex((x) => x.id === t.id) === i)
  const [updateMemos, setUpdateMemos] = useState(true)
  const memoCount = updateMemos ? newMemos.length : 0
  const bankLines = incoming.filter((t) => t.account === 'Bank').map((t) => sortTx(t, stores))
  const bankGroup = (kind: 'Credit Card Payment' | 'Paycheck' | 'Target', label: string) => {
    const rows = bankLines.filter((r) => r.category === kind || (kind === 'Paycheck' && categoryOf(r.category)?.kind === 'income'))
    return rows.length ? { label, amount: sum(rows), count: rows.length } : null
  }

  const commit = async () => {
    for (const p of ready) if (p.statement?.format === 'chase') rememberCard(cardDigits(p.name), p.account)
    const { added, noted, memos } = await addTxs([...incoming, ...newMemos], { updateMemos })
    // Sorted together with what's already here, so a bank line for a Venmo payment is seen as one.
    const fresh = new Set(incoming.map((t) => t.id))
    const sorted = sortAll([...txs, ...incoming], stores).filter((r) => fresh.has(r.id))
    setResult({ added, noted, memos, sorted: sorted.filter((r) => r.category).length, toSort: sorted.filter((r) => !r.category).length })
    setPending([])
  }

  const backup = () => {
    const data: Backup = { app: 'money', version: 1, saved: new Date().toISOString(), txs }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `money-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="grid grid-cols-[1.3fr_1fr] items-start gap-5">
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold">📥 Import</h1>
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`w-full rounded-2xl border-2 border-dashed p-7 text-center ${dragging ? 'border-brand-700 bg-brand-100' : 'border-teal-500 bg-brand-50'}`}
        >
          <b className="text-[15px] text-brand-800">Drop CSV files here</b>
          <span className="mt-1 block text-sm text-stone-500">or click to choose · Chase, Amex, Mastercard, Venmo and bank files are recognized by their columns · a whole year at once is fine</span>
        </button>
        <input ref={input} type="file" accept=".csv,.txt,text/csv" multiple hidden aria-label="Statement files" onChange={(e) => e.target.files && addFiles(e.target.files).then(() => (e.target.value = ''))} />

        {pending.length > 0 && (
          <Card>
            <ul className="divide-y divide-stone-100 text-sm" aria-label="Files">
              {pending.map((p, i) => {
                const st = p.statement
                const fresh = st ? st.txs.filter((t) => !have.has(t.id)).length : 0
                return (
                  <li key={`${p.name}${i}`} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      📄 <b>{p.name}</b>
                      <span className="block text-xs text-stone-500">
                        {p.problem && <span className="text-rose-700">{p.problem}</span>}
                        {st?.format === 'chase' && (
                          <>
                            Chase ·{' '}
                            <select
                              aria-label={`Which Chase card is ${p.name}`}
                              value={p.account}
                              onChange={(e) => setPending(pending.map((x, j) => (j === i ? read({ name: x.name, text: x.text, account: e.target.value }) : x)))}
                              className={`rounded-md border px-1 ${p.account ? 'border-stone-300' : 'border-amber-500 bg-amber-50'}`}
                            >
                              <option value="">which card?</option>
                              {CHASE_CARDS.map((c) => (
                                <option key={c}>{c}</option>
                              ))}
                            </select>
                          </>
                        )}
                        {st?.format === 'amex' && 'Amex · purchases flipped to minus'}
                        {st?.format === 'bank' && 'Bank · summary lines skipped'}
                        {st?.format === 'mastercard' && 'Mastercard · Debit and Credit columns'}
                        {st?.format === 'venmo' && 'Venmo · adds who and what for to the bank’s Venmo lines'}
                        {st?.from && ` · ${dayName(st.from)} – ${dayName(st.to!)}${st.from.slice(0, 4) !== st.to!.slice(0, 4) ? '' : ` ${st.to!.slice(0, 4)}`}`}
                      </span>
                    </span>
                    {st && (
                      <span className="shrink-0 text-right">
                        <b>{fresh} new</b>
                        <span className="block text-xs text-stone-500">
                          {[st.txs.length - fresh && `${st.txs.length - fresh} already in`, st.payments && `${st.payments} card payment${st.payments === 1 ? '' : 's'} skipped`].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    )}
                    <button type="button" aria-label={`Remove ${p.name}`} className="text-stone-400" onClick={() => setPending(pending.filter((_, j) => j !== i))}>
                      ✕
                    </button>
                  </li>
                )
              })}
            </ul>
            {bankLines.length > 0 && (
              <div className="mt-3 border-t border-stone-100 pt-3 text-sm">
                <p className="mb-1 text-xs font-extrabold tracking-wider text-stone-500 uppercase">From the bank</p>
                {[bankGroup('Credit Card Payment', '💳 Credit card payments: ignored, already counted from the cards'), bankGroup('Target', '🎯 Target card payments: count as Target'), bankGroup('Paycheck', '💰 Paychecks: stay on this Mac')]
                  .filter(Boolean)
                  .map((g) => (
                    <p key={g!.label} className="flex justify-between py-0.5">
                      <span>{g!.label}</span>
                      <span className="text-stone-600">{money(Math.abs(g!.amount))}</span>
                    </p>
                  ))}
              </div>
            )}
            {needCard && <p className="mt-2 text-sm text-amber-800">Pick which Chase card each file is. It's remembered for next time.</p>}
            {newMemos.length > 0 && (
              <label className="mt-3 flex items-start gap-2 rounded-xl bg-brand-50 p-2.5 text-sm">
                <input type="checkbox" checked={updateMemos} onChange={(e) => setUpdateMemos(e.target.checked)} className="mt-0.5 size-4 accent-brand-700" />
                <span>
                  <b>
                    Update the memo on {newMemos.length} already here
                  </b>
                  <span className="block text-xs text-stone-600">
                    This file has new memos (like “{newMemos[0].memo.slice(0, 40)}”). Your categories, notes, tags and splits stay as they are.
                  </span>
                </span>
              </label>
            )}
            <button type="button" className={`${button} mt-3 w-full`} disabled={(incoming.length === 0 && memoCount === 0) || needCard} onClick={commit}>
              {[incoming.length && `Add ${incoming.length} transactions`, memoCount && `update ${memoCount} memo${memoCount === 1 ? '' : 's'}`].filter(Boolean).join(' and ').replace(/^u/, 'U') || 'Nothing new to add'}
            </button>
          </Card>
        )}

        {result && (
          <p className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800" role="status">
            ✓ {result.added} new transactions · {result.sorted} sorted · <b>{result.toSort} to sort</b>
            {result.noted > 0 && ` · ${result.noted} Venmo note${result.noted === 1 ? '' : 's'} added to the bank`}
            {result.memos > 0 && ` · ${result.memos} memo${result.memos === 1 ? '' : 's'} updated`}{' '}
            {result.toSort > 0 && (
              <button type="button" className="font-bold underline" onClick={() => go('sort')}>
                Sort them now →
              </button>
            )}
          </p>
        )}
      </div>

      <div className="space-y-4 pt-12">
        <Card title="On this Mac">
          <p className="text-sm">
            <b>{txs.length}</b> transactions
            {txs.length > 0 && ` · ${dayName([...txs].sort((a, b) => a.date.localeCompare(b.date))[0].date)} ${txs.reduce((m, t) => (t.date < m ? t.date : m), '9999').slice(0, 4)} to ${dayName(txs.reduce((m, t) => (t.date > m ? t.date : m), ''))}`}
          </p>
          <p className="mt-1 text-xs text-stone-500">Kept in this browser only. Back up now and then: clearing the browser's data deletes them.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={ghostButton} onClick={backup} disabled={!txs.length}>
              ⬇️ Back up
            </button>
            <button type="button" className={ghostButton} onClick={() => restore.current?.click()}>
              ⬆️ Restore a backup
            </button>
            <input
              ref={restore}
              type="file"
              accept=".json,application/json"
              hidden
              aria-label="Backup file"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                try {
                  const list = readBackup(await f.text())
                  if (confirm(`Replace what's on this Mac with the backup's ${list.length} transactions?`)) await replaceAll(list)
                } catch (err) {
                  alert(err instanceof Error ? err.message : String(err))
                }
              }}
            />
          </div>
          {txs.length > 0 && (
            <button type="button" className="mt-3 text-xs font-bold text-rose-700 underline" onClick={() => confirm('Delete every transaction on this Mac? Uploaded totals stay in the Household Hub.') && replaceAll([])}>
              Delete everything on this Mac
            </button>
          )}
        </Card>
        <Card title="How to get the files">
          <ul className="space-y-1.5 text-sm text-stone-600">
            <li>
              <Pill>Chase</Pill> Account → Download account activity → CSV. One file per card.
            </li>
            <li>
              <Pill>Amex</Pill> Statements & Activity → Download → CSV.
            </li>
            <li>
              <Pill>Bank</Pill> Account activity → Export → CSV.
            </li>
            <li>
              <Pill>Mastercard</Pill> Transactions → Download → CSV (Debit and Credit columns).
            </li>
            <li>
              <Pill>Venmo</Pill> Me → Settings (☰) → Statements → pick a month → Download CSV. One file per month.
            </li>
          </ul>
          <p className="mt-2 text-xs text-stone-500">Pick any date range. Overlaps are fine: lines already here are skipped.</p>
        </Card>
      </div>
    </div>
  )
}
