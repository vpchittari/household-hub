import { useState } from 'react'
import { CATEGORIES, iconOf } from '../../../src/core/money/categories'
import type { Split } from '../../../src/core/money/csv'
import { people, splitPayment } from '../../../src/core/money/owed'
import { creditCandidates, parseTags, type Sorted } from '../../../src/core/money/sort'
import { cleanName, hasAlias, splitVia } from '../../../src/core/money/stores'
import { useMoney } from '../data'
import { button, dayName, field, money, Pill, Segmented } from '../ui'

const MAIN = ['Groceries', 'Food Delivery', 'Dining', 'Thrifting', 'Shopping', 'Household', 'Cats', 'Gifts', 'Entertainment', 'Bills', 'Other']

/**
 * Fix one transaction: its store, category, family or personal, tags and a
 * note. "Save this one" changes only this purchase; "Always" also saves the
 * store and category to the shared store list, so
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
  // Money back on a card: which purchase it's for.
  const isCredit = row.credit !== undefined
  const [creditFor, setCreditFor] = useState<string | null>(row.credit?.for ?? null)
  const candidates = isCredit ? creditCandidates(row, rows).slice(0, 8) : []
  const target = creditFor ? rows.find((r) => r.id === creditFor) : undefined
  if (target && !candidates.some((c) => c.row.id === target.id)) candidates.unshift({ row: target, score: 0 })
  // A purchase split into items, e.g. trash bags · Household · $11.
  type Draft = { item: string; category: string; amount: string; returning?: boolean }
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
  // Someone owes you (part of) this purchase.
  const knownPeople = [...new Set(rows.flatMap((r) => [r.fix?.owed?.who, r.fix?.repays?.who, ...r.tags]).filter((w): w is string => !!w?.trim()))].sort()
  const [owedOn, setOwedOn] = useState(!!row.fix?.owed)
  const [owedWho, setOwedWho] = useState(row.fix?.owed?.who ?? '')
  const [owedAmount, setOwedAmount] = useState(String(row.fix?.owed?.amount ?? row.amount))
  const owedFull = owedOn && !!owedWho.trim() && Number(owedAmount) >= row.amount - 0.001
  // Sending (part of) it back.
  const [retOn, setRetOn] = useState(!!row.fix?.returning?.amount || (row.category === 'Returns' && !row.fix?.splits?.some((x) => x.returning)))
  const [retAmount, setRetAmount] = useState(String(row.fix?.returning?.amount ?? row.amount))
  const retFull = retOn && Number(retAmount) >= row.amount - 0.001
  // Money in that's someone paying you back, put towards what they owe.
  const isPayback = category === 'Paid back' && row.amount < 0
  const [payWho, setPayWho] = useState(row.fix?.repays?.who ?? '')
  const [payItems, setPayItems] = useState<Record<string, string>>(Object.fromEntries((row.fix?.repays?.items ?? []).map((i) => [i.for, String(i.amount)])))
  const withoutThis = rows.map((r) => (r.id === row.id ? { ...r, fix: { ...r.fix, repays: undefined } } : r))
  const payer = isPayback && payWho.trim() ? people(withoutThis).find((p) => p.who.toLowerCase() === payWho.trim().toLowerCase()) : undefined
  const payDebts = payer?.debts.filter((d) => d.left > 0 || payItems[d.row.id]) ?? []
  const payTotal = Math.round(Object.values(payItems).reduce((n, v) => n + (Number(v) || 0), 0) * 100) / 100
  const payProblem = isPayback && payTotal > -row.amount + 0.001 ? `That's more than the ${money(-row.amount)} they sent.` : null
  const pickPayer = (who: string) => {
    setPayWho(who)
    setPayItems(Object.fromEntries(splitPayment(rows, who, -row.amount, row.id).map((i) => [i.for, String(i.amount)])))
  }
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  // The spelling to remember for this store, e.g. "Tj's Max" from "TJ'S MAX #0412 PHILADELPHIA PA".
  const spelling = cleanName(splitVia(row.raw).rest)
  const canAlways = !target && !owedFull && !retFull && !isPayback && category !== 'Owed to me' && category !== 'Returns' && !!category && !!store.trim() && !known?.ask && !['Paycheck', 'Credit Card Payment', 'Investment'].includes(category)
  const others = canAlways ? rows.filter((r) => r.id !== row.id && r.category !== category && (r.store.toLowerCase() === store.trim().toLowerCase() || hasAlias(splitVia(r.raw).rest, spelling))).length : 0

  // Tags save as soon as you add or remove one (the rest waits for Save).
  const changeTags = async (next: string[]) => {
    setTags(next)
    try {
      await setFix([row.id], { ...row.fix, tags: next })
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e))
    }
  }
  const blocked = busy || !(category || target || owedFull || retFull) || !!splitProblem || !!payProblem
  const save = async (always: boolean) => {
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
        category: owedFull ? 'Owed to me' : retFull ? 'Returns' : target || (canAlways && always) ? undefined : category === 'Owed to me' || (category === 'Returns' && !retOn) ? undefined : (category ?? undefined),
        personal,
        tags: allTags,
        note: note.trim(),
        creditFor: isCredit ? creditFor : undefined,
        returning:
          retOn && !retFull && Number(retAmount) > 0
            ? { amount: Math.round(Math.min(Number(retAmount), row.amount) * 100) / 100, refunded: row.fix?.returning?.refunded }
            : row.fix?.returning?.refunded?.length
              ? { refunded: row.fix.returning.refunded }
              : undefined,
        owed: owedOn && owedWho.trim() && Number(owedAmount) > 0 ? { who: owedWho.trim(), amount: Math.round(Math.min(Number(owedAmount), row.amount) * 100) / 100, paid: row.fix?.owed?.paid } : undefined,
        repays: isPayback && payWho.trim()
          ? { who: payWho.trim(), items: Object.entries(payItems).filter(([, v]) => Number(v) > 0).map(([id, v]) => ({ for: id, amount: Math.round(Number(v) * 100) / 100 })) }
          : undefined,
        splits: splits
          .filter((x) => Number(x.amount) > 0)
          .map((x): Split => ({ item: x.item.trim(), category: x.category, amount: Math.round(Number(x.amount) * 100) / 100, ...(x.returning ? { returning: true } : {}) })),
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
              ? `${row.category === 'Credits' ? `Goes in ${iconOf('Credits')} Credits` : row.category === 'Returns' ? `Refund for a return: it cancels it out` : `Takes ${money(-row.amount)} off ${target.category ? `${iconOf(target.category)} ${target.category}` : 'that purchase (sort it first)'}`}${target.personal ? ', personal' : ''}.${row.credit?.guessed && creditFor === row.credit.for ? ' Guessed: change it if it’s wrong.' : ''}`
              : 'Pick a category below; this comes off it.'}
          </p>
        </div>
      )}

      {owedFull && <p className="mt-3 text-[12.5px] text-stone-600">🤝 All of it is owed to you, so it isn't your spending.</p>}
      {retFull && !owedFull && <p className="mt-3 text-[12.5px] text-stone-600">↩️ All of it is going back: it's in Returns until the refund comes.</p>}
      {!target && !owedFull && !retFull && (
        <>
          <p className="mt-3 mb-1 text-[12.5px] font-bold text-stone-600">Category</p>
          <div role="group" aria-label="Category">
            {CATEGORIES.filter((c) => (more || MAIN.includes(c.name) || c.name === category || (row.amount < 0 && c.name === 'Paid back')) && c.name !== 'Owed to me').map((c) => (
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
                    <label className="flex items-center gap-0.5 text-[11.5px] text-stone-600" title="Sending this item back">
                      <input type="checkbox" aria-label={`Returning item ${i + 1}`} checked={!!x.returning} onChange={(e) => set({ returning: e.target.checked })} className="size-3.5 accent-brand-700" />
                      ↩️
                    </label>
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

      <datalist id="people-names">
        {knownPeople.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      {row.amount > 0 && (
        <div className="mt-2">
          <label className="flex items-center gap-2 text-[12.5px] font-bold text-stone-600">
            <input
              type="checkbox"
              checked={retOn}
              onChange={(e) => {
                setRetOn(e.target.checked)
                if (!e.target.checked && category === 'Returns') setCategory(null)
              }}
              className="size-4 accent-brand-700"
            />
            ↩️ Returning this{splits.some((x) => x.returning) ? ' (more than the ticked items)' : ''}
          </label>
          {retOn && (
            <div className="mt-1 flex items-center gap-1.5 rounded-xl bg-amber-50 p-2 text-sm">
              <span className="text-stone-600">Sending back</span>
              <input aria-label="How much is going back" inputMode="decimal" className={`${field} w-20 px-2 py-1 text-right text-sm`} value={retAmount} onChange={(e) => setRetAmount(e.target.value.replace(/[^\d.]/g, ''))} />
              <span className="text-[11.5px] text-stone-500">of {money(row.amount)}. Track it in Owed to me.</span>
            </div>
          )}
          {!retOn && row.amount > 0 && splits.length === 0 && <p className="mt-0.5 text-[11.5px] text-stone-500">Only some items going back? Split it into items and tick ↩️ on those.</p>}
        </div>
      )}
      {row.amount > 0 && (
        <div className="mt-2">
          <label className="flex items-center gap-2 text-[12.5px] font-bold text-stone-600">
            <input
              type="checkbox"
              checked={owedOn}
              onChange={(e) => {
                setOwedOn(e.target.checked)
                if (!e.target.checked && category === 'Owed to me') setCategory(null)
              }}
              className="size-4 accent-brand-700"
            />
            🤝 Someone owes me for this
          </label>
          {owedOn && (
            <div className="mt-1 flex items-center gap-1.5 rounded-xl bg-violet-50 p-2 text-sm">
              <input aria-label="Who owes it" list="people-names" placeholder="Sister" className={`${field} min-w-0 flex-1 px-2 py-1 text-sm`} value={owedWho} onChange={(e) => setOwedWho(e.target.value)} />
              <span className="text-stone-500">owes</span>
              <input aria-label="How much they owe" inputMode="decimal" className={`${field} w-20 px-2 py-1 text-right text-sm`} value={owedAmount} onChange={(e) => setOwedAmount(e.target.value.replace(/[^\d.]/g, ''))} />
            </div>
          )}
          {owedOn && !owedFull && owedWho.trim() && Number(owedAmount) > 0 && (
            <p className="mt-1 text-[11.5px] text-stone-500">The other {money(Math.round((row.amount - Number(owedAmount)) * 100) / 100)} is yours: pick its category above.</p>
          )}
        </div>
      )}
      {isPayback && (
        <div className="mt-3 rounded-xl bg-violet-50 p-2.5" role="group" aria-label="Paid back">
          <label className="block text-[12.5px] font-bold text-violet-900">
            💵 Paid back by
            <input aria-label="Paid back by" list="people-names" placeholder="Sister" className={`${field} mt-1 w-full px-2 py-1 text-sm`} value={payWho} onChange={(e) => pickPayer(e.target.value)} />
          </label>
          {payDebts.map((d) => (
            <label key={d.row.id} className="mt-1.5 flex items-center gap-1.5 text-[12.5px]">
              <span className="min-w-0 flex-1 truncate">
                {dayName(d.row.date)} · {d.row.note || d.row.store} <span className="text-stone-500">({money(d.left)} left)</span>
              </span>
              <input
                aria-label={`Towards ${d.row.note || d.row.store} ${dayName(d.row.date)}`}
                inputMode="decimal"
                className={`${field} w-20 px-2 py-1 text-right text-sm`}
                value={payItems[d.row.id] ?? ''}
                onChange={(e) => setPayItems({ ...payItems, [d.row.id]: e.target.value.replace(/[^\d.]/g, '') })}
              />
            </label>
          ))}
          {payWho.trim() && payDebts.length === 0 && <p className="mt-1 text-[11.5px] text-violet-900">{payWho.trim()} doesn't owe you anything right now.</p>}
          <p className="mt-1 text-[11.5px] text-violet-900">
            {payProblem ? <span className="text-rose-700">{payProblem}</span> : payTotal < -row.amount - 0.001 ? `${money(Math.round((-row.amount - payTotal) * 100) / 100)} isn't put towards anything.` : payWho.trim() ? 'All of it is put towards what they owe.' : 'Pick who sent it.'}
          </p>
        </div>
      )}

      <p className="mt-2 mb-1 text-[12.5px] font-bold text-stone-600">Whose</p>
      <Segmented label="Whose" value={personal ? 'personal' : 'family'} onChange={(v) => setPersonal(v === 'personal')} options={[['family', '👪 Family'], ['personal', '🔒 Personal']]} />

      <p className="mt-3 mb-1 text-[12.5px] font-bold text-stone-600">Tags</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((t) => (
          <button key={t} type="button" aria-label={`Remove tag ${t}`} onClick={() => changeTags(tags.filter((x) => x !== t))}>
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
            if ((e.key === 'Enter' || e.key === ',') && tagText.trim()) {
              e.preventDefault()
              void changeTags(parseTags([...tags, tagText].join(' ')))
              setTagText('')
            }
          }}
          onBlur={() => {
            if (!tagText.trim()) return
            void changeTags(parseTags([...tags, tagText].join(' ')))
            setTagText('')
          }}
        />
        <span className="text-[11px] text-stone-400">Enter adds · saved right away</span>
      </div>

      <label className="mt-3 block text-[12.5px] font-bold text-stone-600">
        Note
        <input className={`${field} mt-1 w-full`} value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} />
      </label>

      <p className="mt-2 text-[11.5px] text-stone-500">Personal, tags and notes are for this purchase only, and stay on this Mac.</p>
      <div className="sticky bottom-0 -mx-4 -mb-4 mt-3 rounded-b-2xl border-t border-stone-100 bg-white px-4 pt-1 pb-3">
      {problem && <p className="mt-2 text-sm text-rose-700">{problem}</p>}
      {!(category || target || owedFull) && (
        <p className="mt-3 text-[12px] text-amber-800">{owedOn ? 'Pick a category for your part, or make all of it owed.' : 'Pick a category to save.'}</p>
      )}
      <button type="button" disabled={blocked} onClick={() => save(false)} className={`${button} mt-3 w-full`}>
        {busy ? 'Saving…' : canAlways ? 'Save just this one · next ›' : 'Save · next ›'}
      </button>
      {canAlways && (
        <>
          <button type="button" disabled={blocked} onClick={() => save(true)} className="mt-2 w-full rounded-xl border border-brand-700 bg-white px-4 py-2 text-sm font-extrabold text-brand-700 hover:bg-brand-50 disabled:opacity-50">
            Save + always: {store.trim()} → {category}
          </button>
          <p className="mt-1 text-[11.5px] text-stone-500">
            “Always” saves a rule to the shared store list, so the other Mac knows too.{others > 0 && ` It also changes ${others} other${others === 1 ? '' : 's'} here.`}
          </p>
        </>
      )}
      </div>
    </section>
  )
}
