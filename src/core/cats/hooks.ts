import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { subDays } from 'date-fns'
import { supabase } from '../../lib/supabase'
import type { PetSupply, TaskWithStatus } from '../../lib/database.types'
import { addToShoppingList, noteKeys } from '../notes/hooks'
import { taskKeys } from '../tasks/hooks'
import type { DoseLog } from './doses'
import { guessCare, planCareSetup, type CareSetup } from './setup'
import { supplyLevel } from './supplies'

/**
 * Data for the Cats tab. Care tasks and medicine are ordinary repeating
 * tasks (areas 'cats' and 'meds'), so logging one uses `useCompleteTask`
 * from core/tasks, and who did it is recorded the same way as chores.
 */

const catKeys = {
  care: (householdId: string) => [...taskKeys.all(householdId), 'cat-care'] as const,
  doseLogs: (householdId: string) => [...taskKeys.all(householdId), 'dose-logs'] as const,
  supplies: (householdId: string) => ['pet-supplies', householdId] as const,
}

/** Every active cat-care and medicine task, with when it was last done and by whom. */
export function useCatCare(householdId: string) {
  return useQuery({
    queryKey: catKeys.care(householdId),
    queryFn: async (): Promise<TaskWithStatus[]> => {
      const { data, error } = await supabase
        .from('task_status')
        .select('*')
        .eq('household_id', householdId)
        .in('area', ['cats', 'meds'])
        .eq('active', true)
        .order('title')
      if (error) throw error
      return data
    },
  })
}

/** Doses given in the last 8 days, for the history grid ("who gave it, when"). */
export function useDoseLogs(householdId: string, doseTaskIds: string[]) {
  return useQuery({
    queryKey: [...catKeys.doseLogs(householdId), doseTaskIds.join(',')],
    enabled: doseTaskIds.length > 0,
    queryFn: async (): Promise<DoseLog[]> => {
      const { data, error } = await supabase
        .from('task_completions')
        .select('id, task_id, done_at, member_id')
        .in('task_id', doseTaskIds)
        .gte('done_at', subDays(new Date(), 8).toISOString())
        .order('done_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

// ---------------------------------------------------------------------------
// Supplies
// ---------------------------------------------------------------------------
export function useSupplies(householdId: string) {
  return useQuery({
    queryKey: catKeys.supplies(householdId),
    queryFn: async (): Promise<PetSupply[]> => {
      const { data, error } = await supabase
        .from('pet_supplies')
        .select('*')
        .eq('household_id', householdId)
        .eq('active', true)
        .order('created_at')
      if (error) throw error
      return data
    },
  })
}

function useSupplyChange<V>(householdId: string, change: (supply: PetSupply, value: V) => Partial<PetSupply>, after?: (supply: PetSupply, next: PetSupply) => Promise<void>) {
  const queryClient = useQueryClient()
  const key = catKeys.supplies(householdId)
  return useMutation({
    mutationFn: async ({ supply, value }: { supply: PetSupply; value: V }) => {
      const patch = change(supply, value)
      const { error } = await supabase.from('pet_supplies').update(patch).eq('id', supply.id)
      if (error) throw error
      await after?.(supply, { ...supply, ...patch })
    },
    onMutate: async ({ supply, value }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<PetSupply[]>(key)
      queryClient.setQueryData<PetSupply[]>(key, (all) => all?.map((s) => (s.id === supply.id ? { ...s, ...change(s, value) } : s)))
      return { before }
    },
    onError: (_e, _v, context) => queryClient.setQueryData(key, context?.before),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: key })
      queryClient.invalidateQueries({ queryKey: noteKeys.shopping(householdId) })
    },
  })
}

/**
 * "Opened a new one": one fewer, and the new one's start date. Reaching the
 * last one puts it on the shared shopping list (once).
 */
export function useOpenSupply(householdId: string) {
  return useSupplyChange<string>(
    householdId,
    (s, memberId) => ({ count: Math.max(0, s.count - 1), opened_at: new Date().toISOString(), updated_by: memberId }),
    async (before, after) => {
      if (supplyLevel(before) === 'good' && supplyLevel(after) !== 'good') await addToShoppingList(householdId, [after.name], null)
    },
  )
}

/**
 * "Bought some": add `value.added` (or set the count exactly with
 * `value.count`). Once there's enough again, it's ticked off the shopping list.
 */
export function useRestockSupply(householdId: string) {
  return useSupplyChange<{ memberId: string; added?: number; count?: number }>(
    householdId,
    (s, v) => ({
      count: Math.min(999, Math.max(0, v.count ?? s.count + (v.added ?? 0))),
      updated_by: v.memberId,
    }),
    async (before, after) => {
      if (supplyLevel(before) === 'good' || supplyLevel(after) !== 'good') return
      const { error } = await supabase
        .from('shopping_items')
        .update({ bought_at: new Date().toISOString(), bought_by: after.updated_by })
        .eq('household_id', householdId)
        .ilike('name', after.name.replace(/[%_\\]/g, '\\$&'))
        .is('bought_at', null)
      if (error) throw error
    },
  )
}

export type SupplyInput = Pick<PetSupply, 'name' | 'icon' | 'unit' | 'unit_note' | 'count' | 'low_at' | 'lasts_days'>

export function useSaveSupply(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: SupplyInput & { id?: string }) => {
      const { id, ...fields } = input
      const { error } = id
        ? await supabase.from('pet_supplies').update(fields).eq('id', id)
        : await supabase.from('pet_supplies').insert({ ...fields, household_id: householdId, opened_at: new Date().toISOString() })
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: catKeys.supplies(householdId) }),
  })
}

export function useRemoveSupply(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('pet_supplies').update({ active: false }).eq('id', id)
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: catKeys.supplies(householdId) }),
  })
}

// ---------------------------------------------------------------------------
// Setting up
// ---------------------------------------------------------------------------
/**
 * Create the starter routine in one go: care tasks, medicine, supplies, and
 * any chores being moved over from the Chores tab (their history comes too).
 */
export function useSetUpCatCare(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ setup, pets, memberId, moveChores }: { setup: CareSetup; pets: { id: string; name: string }[]; memberId: string; moveChores: TaskWithStatus[] }) => {
      const plan = planCareSetup(setup, pets)
      if (plan.tasks.length) {
        const { data, error } = await supabase
          .from('tasks')
          .insert(plan.tasks.map((t) => ({ ...t, household_id: householdId })))
          .select('id, care')
        if (error) throw error
        const reorder = data.find((t) => t.care === 'reorder')
        if (plan.logReorderNow && reorder) {
          const { error: logError } = await supabase.from('task_completions').insert({ household_id: householdId, task_id: reorder.id, member_id: memberId })
          if (logError) throw logError
        }
      }
      if (plan.supplies.length) {
        const { error } = await supabase.from('pet_supplies').insert(plan.supplies.map((s) => ({ ...s, household_id: householdId, updated_by: memberId })))
        if (error) throw error
      }
      for (const chore of moveChores) {
        const { error } = await supabase.from('tasks').update({ area: 'cats', care: guessCare(chore.title) }).eq('id', chore.id)
        if (error) throw error
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all(householdId) })
      queryClient.invalidateQueries({ queryKey: catKeys.supplies(householdId) })
    },
  })
}
