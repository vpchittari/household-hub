import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { CycleDay, CycleDayKind, CyclePeriod } from '../../lib/database.types'

/**
 * Data access for cycle tracking: periods and logged days (ovulation, sex,
 * symptoms). Everything for the household is loaded at once: a year is
 * ~13 periods and a few hundred days.
 */
export const cycleKeys = {
  all: (householdId: string) => ['cycle', householdId] as const,
}

export type CycleData = { periods: CyclePeriod[]; days: CycleDay[] }

export function useCycle(householdId: string) {
  return useQuery({
    queryKey: cycleKeys.all(householdId),
    queryFn: async (): Promise<CycleData> => {
      const [periods, days] = await Promise.all([
        supabase.from('cycle_periods').select('*').eq('household_id', householdId).order('start_on', { ascending: false }),
        supabase.from('cycle_days').select('*').eq('household_id', householdId).order('day', { ascending: false }),
      ])
      if (periods.error) throw periods.error
      if (days.error) throw days.error
      return { periods: periods.data, days: days.data }
    },
  })
}

/** A period started on `day` (today unless you pick another day). */
export function useStartPeriod(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (day: string) => {
      const { data, error } = await supabase.from('cycle_periods').insert({ household_id: householdId, start_on: day }).select('id').single()
      if (error) throw error
      return data.id
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: cycleKeys.all(householdId) }),
  })
}

/** Change a period's dates, or whether its start is an estimate. */
export function useUpdatePeriod(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Pick<CyclePeriod, 'start_on' | 'end_on' | 'estimated'>> }) => {
      const { error } = await supabase.from('cycle_periods').update(patch).eq('id', id)
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: cycleKeys.all(householdId) }),
  })
}

export function useDeletePeriod(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('cycle_periods').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: cycleKeys.all(householdId) }),
  })
}

/**
 * Tick or untick something on a day: ovulation, sex, or a symptom. The
 * screen updates straight away; if saving fails it goes back.
 */
export function useToggleDay(householdId: string) {
  const queryClient = useQueryClient()
  const key = cycleKeys.all(householdId)
  return useMutation({
    mutationFn: async (v: DayToggle) => {
      // Already ticked (on the screen before this tap): untick it.
      if (v.wasOn) {
        const { error } = await supabase
          .from('cycle_days')
          .delete()
          .eq('household_id', householdId)
          .eq('day', v.day)
          .eq('kind', v.kind)
          .eq('symptom', v.symptom ?? '')
        if (error) throw error
        return
      }
      const { error } = await supabase.from('cycle_days').insert({ household_id: householdId, day: v.day, kind: v.kind, symptom: v.symptom ?? '' })
      // Someone else ticked it a moment ago: that's fine.
      if (error && error.code !== '23505') throw error
    },
    onMutate: async (v) => {
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<CycleData>(key)
      queryClient.setQueryData<CycleData>(key, (data) => {
        if (!data) return data
        if (v.wasOn) return { ...data, days: data.days.filter((d) => !(d.day === v.day && d.kind === v.kind && d.symptom === (v.symptom ?? ''))) }
        const temp: CycleDay = { id: `temp-${Math.random()}`, household_id: householdId, day: v.day, kind: v.kind, symptom: v.symptom ?? '', created_at: new Date().toISOString(), created_by: null }
        return { ...data, days: [temp, ...data.days] }
      })
      return { before }
    },
    onError: (_e, _v, context) => queryClient.setQueryData(key, context?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

export type DayToggle = { day: string; kind: CycleDayKind; symptom?: string; wasOn: boolean }

/** Is something logged on a day? */
export function isLogged(data: CycleData | undefined, day: string, kind: CycleDayKind, symptom = '') {
  return !!data?.days.some((d) => d.day === day && d.kind === kind && d.symptom === symptom)
}
