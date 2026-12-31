import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../../src/lib/supabase'
import type { BudgetMonth, Member, MoneyStore } from '../../src/lib/database.types'
import { DEFAULT_STORES, type Store } from '../../src/core/money/stores'
import { partsOf, sortAll, type Sorted } from '../../src/core/money/sort'
import { venmoNotes } from '../../src/core/money/venmo'
import { clearTxs, loadTxs, saveTxs, type Fix, type Tx } from './local'

/**
 * Everything the screens share: who's logged in, the household's store list
 * (from the database), this Mac's transactions (from IndexedDB), and the
 * sorted rows worked out from both.
 */
type Money = {
  me: Member
  members: Member[]
  stores: (Store & { id: string })[]
  rows: Sorted[]
  /** rows with split purchases broken into their items: use these for totals. */
  parts: Sorted[]
  txs: Tx[]
  uploads: BudgetMonth[]
  /** Adds what's new; returns how many, and how many bank lines got a Venmo note. */
  addTxs: (txs: Tx[], opts?: { updateMemos?: boolean }) => Promise<{ added: number; noted: number; memos: number }>
  replaceAll: (txs: Tx[]) => Promise<void>
  setFix: (ids: string[], fix: Fix) => Promise<void>
  saveStore: (store: Store & { id?: string }) => Promise<void>
  deleteStore: (id: string) => Promise<void>
  refreshUploads: () => Promise<void>
}

const Ctx = createContext<Money | null>(null)
export const useMoney = () => useContext(Ctx)!

const toStore = (s: MoneyStore) => ({ id: s.id, name: s.name, aliases: s.aliases, category: s.category, ask: s.ask, watch: s.watch })

export function MoneyProvider({ session, children }: { session: Session; children: ReactNode }) {
  const [me, setMe] = useState<Member | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [stores, setStores] = useState<(Store & { id: string })[]>([])
  const [txs, setTxs] = useState<Tx[] | null>(null)
  const [uploads, setUploads] = useState<BudgetMonth[]>([])
  const [problem, setProblem] = useState<string | null>(null)

  const loadStores = useCallback(async (householdId: string) => {
    const { data, error } = await supabase.from('money_stores').select('*').eq('household_id', householdId).order('name')
    if (error) throw error
    if (data.length === 0) {
      // First time: start from your usual stores.
      const { error: seedError } = await supabase.from('money_stores').insert(DEFAULT_STORES.map((s) => ({ ...s, household_id: householdId })))
      // 23505: another load (React's dev double start, or the other Mac) seeded at the same moment.
      // The insert is one statement, so theirs went in whole and ours added nothing: just read it.
      if (seedError && seedError.code !== '23505') throw seedError
      return loadStores(householdId)
    }
    setStores(data.map(toStore))
  }, [])

  const refreshUploads = useCallback(async () => {
    if (!me) return
    const { data, error } = await supabase.from('budget_months').select('*').eq('household_id', me.household_id)
    if (error) throw error
    setUploads(data)
  }, [me])

  useEffect(() => {
    ;(async () => {
      try {
        const { data: mine, error } = await supabase.from('members').select('*').eq('auth_user_id', session.user.id).limit(1)
        if (error) throw error
        if (!mine[0]) throw new Error('This login is not in a household yet. Set it up in the Household Hub app first.')
        const { data: all } = await supabase.from('members').select('*').eq('household_id', mine[0].household_id)
        setMembers(all ?? [mine[0]])
        await loadStores(mine[0].household_id)
        setMe(mine[0])
        setTxs(await loadTxs())
      } catch (e) {
        setProblem(e instanceof Error ? e.message : (e as { message?: string }).message ?? String(e))
      }
    })()
  }, [session, loadStores])

  useEffect(() => {
    refreshUploads().catch((e) => setProblem(e.message))
  }, [refreshUploads])

  const rows = useMemo(() => sortAll(txs ?? [], stores).sort((a, b) => b.date.localeCompare(a.date) || a.raw.localeCompare(b.raw)), [txs, stores])
  const parts = useMemo(() => partsOf(rows), [rows])

  const value = useMemo<Money | null>(() => {
    if (!me || !txs) return null
    return {
      me,
      members,
      stores,
      rows,
      parts,
      txs,
      uploads,
      refreshUploads,
      addTxs: async (incoming, opts) => {
        const have = new Set(txs.map((t) => t.id))
        const fresh = incoming.filter((t) => !have.has(t.id))
        // The same file downloaded again with memos (what each purchase was): take the new memo. Your fixes stay.
        const memoOf = new Map(opts?.updateMemos ? incoming.filter((t) => have.has(t.id) && t.memo).map((t) => [t.id, t.memo]) : [])
        let memos = 0
        const updated = txs.map((t) => {
          const memo = memoOf.get(t.id)
          if (!memo || memo === t.memo) return t
          memos++
          return { ...t, memo }
        })
        // Venmo says who and what for: write it as a note on the bank's Venmo lines, unless you wrote one.
        const merged = [...updated, ...fresh]
        const notes = venmoNotes(merged)
        let noted = 0
        const all = merged.map((t) => {
          const note = notes.get(t.id)
          if (!note || t.fix?.note) return t
          noted++
          return { ...t, fix: { ...t.fix, note } }
        })
        await saveTxs(all.filter((t, i) => i >= txs.length || t !== txs[i]))
        setTxs(all)
        return { added: fresh.length, noted, memos }
      },
      replaceAll: async (all) => {
        await clearTxs()
        await saveTxs(all)
        setTxs(all)
      },
      setFix: async (ids, fix) => {
        const changed = txs.filter((t) => ids.includes(t.id)).map((t) => ({ ...t, fix }))
        await saveTxs(changed)
        const byId = new Map(changed.map((t) => [t.id, t]))
        setTxs(txs.map((t) => byId.get(t.id) ?? t))
      },
      saveStore: async ({ id, ...store }) => {
        const row = { ...store, household_id: me.household_id, updated_at: new Date().toISOString() }
        const { error } = id ? await supabase.from('money_stores').update(row).eq('id', id) : await supabase.from('money_stores').insert(row)
        if (error) throw new Error(error.code === '23505' ? `There's already a store called ${store.name}.` : error.message)
        await loadStores(me.household_id)
      },
      deleteStore: async (id) => {
        const { error } = await supabase.from('money_stores').delete().eq('id', id)
        if (error) throw error
        await loadStores(me.household_id)
      },
    }
  }, [me, members, stores, rows, parts, txs, uploads, refreshUploads, loadStores])

  if (problem) return <Centered>⚠️ {problem}</Centered>
  if (!value) return <Centered>Opening…</Centered>
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const Centered = ({ children }: { children: ReactNode }) => <div className="flex min-h-screen items-center justify-center p-8 text-center text-stone-600">{children}</div>
