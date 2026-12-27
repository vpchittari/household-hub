import { useState } from 'react'
import { CATEGORIES, iconOf } from '../../../src/core/money/categories'
import type { Split } from '../../../src/core/money/csv'
import { creditCandidates, parseTags, type Sorted } from '../../../src/core/money/sort'
import { cleanName, hasAlias, splitVia } from '../../../src/core/money/stores'
import { useMoney } from '../data'
import { button, dayName, field, money, Pill, Segmented } from '../ui'

const MAIN = ['Groceries', 'Food Delivery', 'Dining', 'Thrifting', 'Shopping', 'Household', 'Cats', 'Gifts', 'Entertainment', 'Bills', 'Returns', 'Other']

/**
 * Fix one transaction: its store, category, family or personal, tags and a
 * note. "Always" saves the store and category to the shared store list, so
 * every purchase there (on both Macs) is sorted the same way.
 */
export function FixPanel({ row, onClose, onSaved }: { row: Sorted; onClose: () => void; onSaved: () => void }) {
  const { stores, setFix, saveStore, rows } = useMoney()
  const [store, setStore] = useState(row.store)
  const [category, setCategory] = useState<string | null>(row.category)
  const [personal, setPersonal] = useState(row.personal)
  const [tags, setTags] = useState(row.tags)
  const [tagText, setTagText] = useState('')
  const [note, setNote] = useState(row.note)
  const [more, setMore] = useState(!MAIN.includes(row.category ?? 'Other'))
  const known = stores.find((s) => s.name.toLowerCase() === store.trim().toLowerCase())
  const [always, setAlways] = useState(!known?.ask && row.how !== 'store')
  // Money back on a card: which purchase it's for.
  const isCredit = row.credit !== undefined
  const [creditFor, setCreditFor] = useState<string | null>(row.credit?.for ?? null)
  const candidates = isCredit ? creditCandidates(row, rows).slice(0, 8) : []
  const target = creditFor ? rows.find((r) => r.id === creditFor) : undefined
  if (target && !candidates.some((c) => c.row.id === target.id)) candidates.unshift({ row: target, score: 0 })
  // A purchase split into items, e.g. trash bags · Household · $11.
  type Draft = { item: string; category: string; amount: string }
  const [splits, setSplits] = useState<Draft[]>((row.fix?.splits ?? []).map((x) => ({ ...x, amount: String(x.amount) })))
  const memoItems = row.memo.split(/\s*[+,;]\s*/).filter(Boolean)
  const splitTotal = Math.round(splits.reduce((n, x) => n + (Number(x.amount) || 0), 0) * 100) / 100
  const splitProblem = !splits.length
    ? null
    : splits.some((x) => x.amount && !(Number(x.amount) > 0))
    ? 'Amounts must be more than $0.'
    : splitTotal > row.amount + 0.001
      ? `The items add up to more than ${money(row.amount)}.`
      : null
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  // The spelling to remember for this store, e.g. "Tj's Max" from "TJ'S MAX #0412 PHILADELPHIA PA".
  const spelling = cleanName(splitVia(row.raw).rest)
  const canAlways = !target && !!category && !!store.trim() && !known?.ask && !['Paycheck', 'Credit Card Payment', 'Investment'].includes(category)
  const others = canAlways && always ? rows.filter((r) => r.id !== row.id && r.category !== category && (r.store.toLowerCase() === store.trim().toLowerCase() || hasAlias(splitVia(r.raw).rest, spelling))).length : 0

  const save = async () => {
    setBusy(true)
    setProblem(null)
    try {
      const allTags = parseTags([...tags, tagText].join(' '))
      const name = store.trim()
      if (canAlways && always) {
        // Remember the store (with this spelling) and its usual category, for everyone.
        const aliases = known ? known.aliases : [name]
        const needsSpelling = !aliases.some((a) => hasAlias(splitVia(row.raw).rest, a))
        await saveStore({ ...(known ?? { name, ask: false, watch: false }), category, aliases: needsSpelling ? [...aliases, spelling] : aliases })
      }
      await setFix([row.id], {
        store: name && name !== row.store ? name : row.fix?.store,
        // With "always", the store's rule decides, so changing the rule later changes this too.
        category: target || (canAlways && always) ? undefined : (category ?? undefined),
        personal,
        tags: allTags,
        note: note.trim(),
        creditFor: isCredit ? creditFor : undefined,
        splits: splits
          .filter((x) => Number(x.amount) > 0)
          .map((x): Split => ({ item: x.item.trim(), category: x.category, amount: Math.round(Number(x.amount) * 100) / 100 })),
      })
      onSaved()
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const chip = (on: boolean) => `mr-1.5 mb-1.5 inline-block rounded-full border px-2.5 py-1 text-[12.5px] font-bold ${on ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-200 bg-white text-stone-600'}`

  return (
    <section aria-label="Fix transaction" className="rounded-2xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5">
      <div className="flex items-start justify-between">
        <b className="text-base">
          {dayName(row.date)} · {money(row.amount)}
        </b>
        <button type="button" aria-label="Close" onClick={onClose} className="text-stone-400">
          ✕
        </button>
      </div>
      <p className="mt-1 font-mono text-[11px] text-stone-400">
        {row.raw} · {row.account}
      </p>
      {row.memo && <p className="mt-1 text-[13px] text-stone-600">📝 {row.memo}</p>}

      <label className="mt-3 block text-[12.5px] font-bold text-stone-600">
        Store
        <input className={`${field} mt-1 w-full`} list="store-names" value={store} onChange={(e) => setStore(e.target.value)} />
      </label>
      <datalist id="store-names">
        {stores.map((s) => (
          <option key={s.id} value={s.name} />
        ))}
      </datalist>
      {known && <p className="mt-1 text-[11.5px] text-stone-500">From your store list{known.ask ? ': always asked, pick for this one' : ''}.</p>}

      {isCredit && (
        <div className="mt-3 rounded-xl bg-emerald-50 p-2.5">
          <label className="block text-[12.5px] font-bold text-emerald-900">
            ↩ Money back for
            <select aria-label="Money back for" className={`${field} mt-1 w-full py-1.5 text-sm`} value={creditFor ?? ''} onChange={(e) => setCreditFor(e.target.value || null)}>
              <option value="">Not for one purchase: pick a category</option>
              {candidates.map(({ row: c }) => (
                <option key={c.id} value={c.id}>
                  {dayName(c.date)} · {c.store} · {money(c.amount)}
                  {c.category ? ` · ${c.category}` : ''}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-1 text-[11.5px] text-emerald-900">
            {target
              ? `${row.category === 'Credits' ? `Goes in ${iconOf('Credits')} Credits` : `Takes ${money(-row.amount)} off ${target.category ? `${iconOf(target.category)} ${target.category}` : 'that purchase (sort it first)'}`}${target.personal ? ', personal' : ''}.${row.credit?.guessed && creditFor === row.credit.for ? ' Guessed: change it if it’s wrong.' : ''}`
              : 'Pick a category below; this comes off it.'}
          </p>
        </div>
      )}

      {!target && (
        <>
          <p className="mt-3 mb-1 text-[12.5px] font-bold text-stone-600">Category</p>
          <div role="group" aria-label="Category">
            {CATEGORIES.filter((c) => more || MAIN.includes(c.name) || c.name === category).map((c) => (
              <button key={c.name} type="button" aria-pressed={category === c.name} onClick={() => setCategory(c.name)} className={chip(category === c.name)}>
                {c.icon} {c.name}
              </button>
            ))}
            {!more && (
              <button type="button" onClick={() => setMore(true)} className={chip(false)}>
                more ▾
              </button>
            )}
          </div>
        </>
      )}

      {row.amount > 0 && (
        <div className="mt-2">
          {splits.length === 0 ? (
            <button
              type="button"
              className="text-[12.5px] font-bold text-brand-700 underline"
              onClick={() => setSplits((memoItems.length ? memoItems : ['']).map((item) => ({ item, category: 'Household', amount: '' })))}
            >
              ✂️ Split into items
            </button>
          ) : (
            <div role="group" aria-label="Items" className="rounded-xl border border-stone-200 p-2">
              <p className="mb-1 text-[12.5px] font-bold text-stone-600">✂️ Items with their own category</p>
              {splits.map((x, i) => {
                const set = (patch: Partial<Draft>) => setSplits(splits.map((y, j) => (j === i ? { ...y, ...patch } : y)))
                return (
                  <div key={i} className="mb-2 flex flex-wrap items-center gap-1 border-b border-stone-100 pb-2 last:border-0">
                    <input aria-label={`Item ${i + 1}`} placeholder="trash bags" className={`${field} w-full px-2 py-1 text-sm`} value={x.item} onChange={(e) => set({ item: e.target.value })} />
                    <select aria-label={`Item ${i + 1} category`} className={`${field} min-w-0 flex-1 px-1 py-1 text-sm`} value={x.category} onChange={(e) => set({ category: e.target.value })}>
                      {CATEGORIES.filter((c) => c.kind === 'spend').map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.icon} {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label={`Item ${i + 1} amount`}
                      inputMode="decimal"
                      placeholder="$"
                      className={`${field} w-20 px-2 py-1 text-right text-sm`}
                      value={x.amount}
                      onChange={(e) => set({ amount: e.target.value.replace(/[^\d.]/g, '') })}
                    />
                    <button type="button" aria-label={`Remove item ${i + 1}`} className="text-stone-400" onClick={() => setSplits(splits.filter((_, j) => j !== i))}>
                      ✕
                    </button>
                  </div>
                )
              })}
              <button type="button" className="text-[12.5px] font-bold text-brand-700" onClick={() => setSplits([...splits, { item: '', category: 'Household', amount: '' }])}>
                ＋ Add item
              </button>
              <p className="mt-1 text-[11.5px] text-stone-500">
                {splitProblem ? <span className="text-rose-700">{splitProblem}</span> : `The other ${money(Math.round((row.amount - splitTotal) * 100) / 100)} stays in ${category ?? 'the category above'}.`}
              </p>
            </div>
          )}
        </div>
      )}

      <p className="mt-2 mb-1 text-[12.5px] font-bold text-stone-600">Whose</p>
      <Segmented label="Whose" value={personal ? 'personal' : 'family'} onChange={(v) => setPersonal(v === 'personal')} options={[['family', '👪 Family'], ['personal', '🔒 Personal']]} />

      <p className="mt-3 mb-1 text-[12.5px] font-bold text-stone-600">Tags</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((t) => (
          <button key={t} type="button" aria-label={`Remove tag ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))}>
            <Pill tone="violet">#{t} ✕</Pill>
          </button>
        ))}
        <input
          aria-label="Add tags"
          className={`${field} w-36 py-1 text-sm`}
          placeholder="#Mom, gift"
          value={tagText}
          onChange={(e) => setTagText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && tagText.trim()) {
              e.preventDefault()
              setTags(parseTags([...tags, tagText].join(' ')))
              setTagText('')
            }
          }}
        />
      </div>

      <label className="mt-3 block text-[12.5px] font-bold text-stone-600">
        Note
        <input className={`${field} mt-1 w-full`} value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
      </label>

      {canAlways && (
        <label className="mt-3 flex gap-2 border-t border-stone-100 pt-3 text-sm">
          <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} className="mt-0.5 size-4 accent-brand-700" />
          <span>
            <b>Always:</b> {store.trim()} → {category}
            <span className="block text-[11.5px] text-stone-500">
              Family by default.{others > 0 && ` Also changes ${others} other${others === 1 ? '' : 's'} here.`} Saved to the shared store list, so the other Mac knows too.
            </span>
          </span>
        </label>
      )}
      {problem && <p className="mt-2 text-sm text-rose-700">{problem}</p>}
      <button type="button" disabled={busy || !(category || target) || !!splitProblem} onClick={save} className={`${button} mt-3 w-full`}>
        {busy ? 'Saving…' : 'Save · next ›'}
      </button>
      <p className="mt-2 text-[11.5px] text-stone-500">Personal, tags and notes are for this purchase only, and stay on this Mac.</p>
    </section>
  )
}
