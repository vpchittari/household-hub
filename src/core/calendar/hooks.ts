import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { CalendarEvent, OfficeDay, OfficeMode, OfficeUsual } from '../../lib/database.types'

/**
 * Calendar events and office days. Everything else on the calendar comes
 * from the other tabs' own hooks (chores, meals, notes, finance).
 */

export const calendarKeys = {
  events: (householdId: string) => ['calendar-events', householdId] as const,
  office: (householdId: string) => ['office', householdId] as const,
}

/** Every event (they're few; repeats are worked out on the phone). */
export function useCalendarEvents(householdId: string) {
  return useQuery({
    queryKey: calendarKeys.events(householdId),
    queryFn: async (): Promise<CalendarEvent[]> => {
      const { data, error } = await supabase.from('calendar_events').select('*').eq('household_id', householdId).order('starts_on')
      if (error) throw error
      return data
    },
  })
}

export type EventInput = Omit<CalendarEvent, 'id' | 'household_id' | 'created_at' | 'created_by'>

/** Add or change an event. An invite with a `uid` already here is updated, not added twice. */
export function useSaveEvent(householdId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...input }: EventInput & { id?: string }) => {
      const row = { ...input, household_id: householdId }
      const { error } = id
        ? await supabase.from('calendar_events').update(row).eq('id', id)
        : input.uid
          ? await supabase.from('calendar_events').upsert(row, { onConflict: 'household_id,uid' })
          : await supabase.from('calendar_events').insert(row)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: calendarKeys.events(householdId) }),
  })
}

export function useDeleteEvent(householdId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('calendar_events').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: calendarKeys.events(householdId) }),
  })
}

/** Office days from a few weeks back to a few ahead, and everyone's usual week. */
export function useOffice(householdId: string, from: string, to: string) {
  return useQuery({
    queryKey: [...calendarKeys.office(householdId), from, to],
    queryFn: async (): Promise<{ days: OfficeDay[]; usual: OfficeUsual[] }> => {
      const [days, usual] = await Promise.all([
        supabase.from('office_days').select('*').eq('household_id', householdId).gte('day', from).lte('day', to),
        supabase.from('office_usual').select('*').eq('household_id', householdId),
      ])
      if (days.error) throw days.error
      if (usual.error) throw usual.error
      return { days: days.data, usual: usual.data }
    },
  })
}

/** Set where you are on a day (yours only). */
export function useSetOfficeDay(householdId: string, memberId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ day, mode }: { day: string; mode: OfficeMode }) => {
      const { error } = await supabase.from('office_days').upsert({ household_id: householdId, member_id: memberId, day, mode, updated_at: new Date().toISOString() }, { onConflict: 'member_id,day' })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: calendarKeys.office(householdId) }),
  })
}

/** Set your usual week: one mode per weekday (1 = Monday). */
export function useSetOfficeUsual(householdId: string, memberId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ weekday, mode }: { weekday: number; mode: OfficeMode }) => {
      const { error } = await supabase.from('office_usual').upsert({ household_id: householdId, member_id: memberId, weekday, mode }, { onConflict: 'member_id,weekday' })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: calendarKeys.office(householdId) }),
  })
}
