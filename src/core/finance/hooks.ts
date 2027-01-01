import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { BudgetLine, BudgetMonth, CardStatement, FinanceBill, FinanceCard, FinanceChecking, FinanceMove, FinancePaid, FinancePay, SavingsJar } from '../../lib/database.types'
import { STARTER_BUDGET } from './finance'

/**
 * Finance data. It's a handful of small tables, so it's all loaded together
 * in one query and every change reloads it. The budget starts with the
 * three starter lines the first time anyone opens it.
 */

export type FinanceData = {
  checking: FinanceChecking | null
  pay: FinancePay[]
  bills: FinanceBill[]
  cards: FinanceCard[]
  statements: CardStatement[]
  paid: FinancePaid[]
  jars: SavingsJar[]
  moves: FinanceMove[]
  budget: BudgetLine[]
  /** Everyone's monthly totals from the Money app. */
  uploads: BudgetMonth[]
}

export const financeKeys = { all: (householdId: string) => ['finance', householdId] as const }

async function rows<T>(query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

async function load(householdId: string): Promise<FinanceData> {
  const since = new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10)
  const [checking, pay, bills, cards, statements, paid, jars, moves, budget, uploads] = await Promise.all([
    rows(supabase.from('finance_checking').select('*').eq('household_id', householdId)),
    rows(supabase.from('finance_pay').select('*').eq('household_id', householdId)),
    rows(supabase.from('finance_bills').select('*').eq('household_id', householdId).order('due_day')),
    rows(supabase.from('finance_cards').select('*').eq('household_id', householdId).order('name')),
    rows(supabase.from('card_statements').select('*').eq('household_id', householdId).gte('period_to', since)),
    rows(supabase.from('finance_paid').select('*').eq('household_id', householdId).gte('month', since)),
    rows(supabase.from('savings_jars').select('*').eq('household_id', householdId).order('created_at')),
    rows(supabase.from('finance_moves').select('*').eq('household_id', householdId).order('moved_on', { ascending: false })),
    rows(supabase.from('budget_lines').select('*').eq('household_id', householdId).order('created_at')),
    rows(supabase.from('budget_months').select('*').eq('household_id', householdId).gte('month', since)),
  ])
  return { checking: checking[0] ?? null, pay, bills, cards, statements, paid, jars, moves, budget, uploads }
}

export function useFinance(householdId: string) {
  return useQuery({
    queryKey: financeKeys.all(householdId),
    queryFn: async () => {
      const data = await load(householdId)
      if (data.budget.length) return data
      // First time: start with the usual three. Another phone may do it at the same moment (23505): just reload.
      const { error } = await supabase.from('budget_lines').insert(STARTER_BUDGET.map((b) => ({ ...b, household_id: householdId })))
      if (error && error.code !== '23505') throw error
      return load(householdId)
    },
  })
}

/** Run any change, then reload finance. `fn` gets the supabase client. */
export function useFinanceChange<A>(householdId: string, fn: (args: A) => PromiseLike<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (args: A) => {
      const r = await fn(args)
      if (r && typeof r === 'object' && 'error' in r && r.error) throw r.error
      return r
    },
    onSettled: () => qc.invalidateQueries({ queryKey: financeKeys.all(householdId) }),
  })
}

/** "$1,200.50", "1200", "1,200" → 1200.5; '' → null; anything else → NaN. */
export function parseAmount(text: string): number | null {
  const t = text.replace(/[$,\s]/g, '')
  if (t === '') return null
  if (!/^\d{1,9}(\.\d{0,2})?$/.test(t)) return NaN
  return Math.round(Number(t) * 100) / 100
}

export const dollars = (v: number | string, cents = false) =>
  Number(v).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })
