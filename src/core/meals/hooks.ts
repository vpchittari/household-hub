import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { GroceryTrip, Meal, MealSlot, MealSlotKey } from '../../lib/database.types'
import { isEmpty, type PlanRow } from './plan'

/**
 * Data access for meal planning: the meal library, the plan (one row per day
 * and meal), and grocery trips. Every change refreshes everything under
 * mealKeys.all, which is small (a few months of meals).
 */
export const mealKeys = {
  all: (householdId: string) => ['meals', householdId] as const,
  library: (householdId: string) => ['meals', householdId, 'library'] as const,
  slots: (householdId: string, from: string, to: string) => ['meals', householdId, 'slots', from, to] as const,
  trips: (householdId: string, from: string) => ['meals', householdId, 'trips', from] as const,
}

function useRefresh(householdId: string) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: mealKeys.all(householdId) })
}

/** The meal library, A to Z. */
export function useMeals(householdId: string) {
  return useQuery({
    queryKey: mealKeys.library(householdId),
    queryFn: async (): Promise<Meal[]> => {
      const { data, error } = await supabase.from('meals').select('*').eq('household_id', householdId).order('name')
      if (error) throw error
      return data
    },
  })
}

export type MealDraft = Pick<Meal, 'name' | 'icon' | 'cook_minutes' | 'effort' | 'ingredients' | 'notes' | 'makes'>

/** Add a meal (no id) or change one. Returns the saved meal. */
export function useSaveMeal(householdId: string) {
  const refresh = useRefresh(householdId)
  return useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: Partial<MealDraft> & { name: string } }): Promise<Meal> => {
      const row = { ...draft, name: draft.name.trim() }
      const { data, error } = id
        ? await supabase.from('meals').update(row).eq('id', id).select('*').single()
        : await supabase.from('meals').insert({ household_id: householdId, ...row }).select('*').single()
      if (error?.code === '23505') throw new Error(`There's already a meal called "${row.name}".`)
      if (error) throw error
      return data
    },
    onSettled: refresh,
  })
}

/** Delete a meal from the library. Plans that used it keep its name. */
export function useDeleteMeal(householdId: string) {
  const refresh = useRefresh(householdId)
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('meals').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: refresh,
  })
}

/** The plan from `from` to `to` (days, both included). */
export function useMealSlots(householdId: string, from: string, to: string) {
  return useQuery({
    queryKey: mealKeys.slots(householdId, from, to),
    queryFn: async (): Promise<MealSlot[]> => {
      const { data, error } = await supabase.from('meal_slots').select('*').eq('household_id', householdId).gte('day', from).lte('day', to).order('day')
      if (error) throw error
      return data
    },
  })
}

export type SlotChange = { day: string; slot: MealSlotKey } & Partial<Pick<MealSlot, 'kind' | 'items' | 'cooked_by' | 'place' | 'cost' | 'paid_by' | 'split'>>

const blank = { kind: 'meal' as const, items: [], cooked_by: [], place: null, cost: null, paid_by: null, split: false }

/** Save one day's meal. A slot left with nothing in it is removed. */
export function useSaveSlot(householdId: string) {
  const refresh = useRefresh(householdId)
  return useMutation({
    mutationFn: async (change: SlotChange) => {
      const row = { ...blank, ...change }
      if (isEmpty(row)) {
        const { error } = await supabase.from('meal_slots').delete().eq('household_id', householdId).eq('day', change.day).eq('slot', change.slot)
        if (error) throw error
        return
      }
      const { error } = await supabase
        .from('meal_slots')
        .upsert({ household_id: householdId, ...row, updated_at: new Date().toISOString() }, { onConflict: 'household_id,day,slot' })
      if (error) throw error
    },
    onSettled: refresh,
  })
}

/** Plan several meals at once (copying a week, meal-prep leftovers). Meals already planned are kept. */
export function usePlanMany(householdId: string) {
  const refresh = useRefresh(householdId)
  return useMutation({
    mutationFn: async (rows: PlanRow[]) => {
      if (rows.length === 0) return
      const { error } = await supabase
        .from('meal_slots')
        .upsert(
          rows.map((r) => ({ household_id: householdId, ...blank, ...r })),
          { onConflict: 'household_id,day,slot', ignoreDuplicates: true, defaultToNull: false },
        )
      if (error) throw error
    },
    onSettled: refresh,
  })
}

/** Grocery trips from `from` on, newest first. */
export function useGroceryTrips(householdId: string, from: string) {
  return useQuery({
    queryKey: mealKeys.trips(householdId, from),
    queryFn: async (): Promise<GroceryTrip[]> => {
      const { data, error } = await supabase.from('grocery_trips').select('*').eq('household_id', householdId).gte('shopped_on', from).order('shopped_on', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export type TripDraft = Pick<GroceryTrip, 'shopped_on' | 'total' | 'store'>

/** Log a grocery trip (no id) or change one. */
export function useSaveTrip(householdId: string) {
  const refresh = useRefresh(householdId)
  return useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: Partial<TripDraft> }) => {
      const row = { ...draft, store: draft.store?.trim() || null }
      const { error } = id ? await supabase.from('grocery_trips').update(row).eq('id', id) : await supabase.from('grocery_trips').insert({ household_id: householdId, ...row })
      if (error) throw error
    },
    onSettled: refresh,
  })
}

export function useDeleteTrip(householdId: string) {
  const refresh = useRefresh(householdId)
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('grocery_trips').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: refresh,
  })
}
