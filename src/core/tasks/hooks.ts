import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { Database, TaskArea, TaskWithStatus } from '../../lib/database.types'

/**
 * Data access for repeating tasks. Chores use area 'chores'; cat care,
 * upkeep and medication reorders will reuse these hooks with their own area.
 *
 * After any change we invalidate ['tasks', householdId], which refreshes
 * every list and card that shows tasks (Chores tab, Home card…).
 */

export const taskKeys = {
  all: (householdId: string) => ['tasks', householdId] as const,
  list: (householdId: string, area: TaskArea) => ['tasks', householdId, area] as const,
}

export type TaskInput = Pick<
  Database['public']['Tables']['tasks']['Insert'],
  'title' | 'interval_value' | 'interval_unit' | 'effort' | 'est_minutes' | 'time_of_day' | 'show_banner' | 'notes'
>

/** Active tasks in an area, each with when it was last done and by whom. */
export function useTasks(householdId: string, area: TaskArea = 'chores') {
  return useQuery({
    queryKey: taskKeys.list(householdId, area),
    queryFn: async (): Promise<TaskWithStatus[]> => {
      const { data, error } = await supabase
        .from('task_status')
        .select('*')
        .eq('household_id', householdId)
        .eq('area', area)
        .eq('active', true)
      if (error) throw error
      return data
    },
  })
}

/** Log "done now" for a task. Returns the new completion's id (for Undo). */
export function useCompleteTask(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { taskId: string; memberId: string }) => {
      const { data, error } = await supabase
        .from('task_completions')
        .insert({ household_id: householdId, task_id: input.taskId, member_id: input.memberId })
        .select('id')
        .single()
      if (error) throw error
      return data.id
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all(householdId) }),
  })
}

/** Remove a completion logged by mistake. The event log records the undo. */
export function useUndoCompletion(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (completionId: string) => {
      const { error } = await supabase.from('task_completions').delete().eq('id', completionId)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all(householdId) }),
  })
}

/** Create a task (no id) or update one (with id). */
export function useSaveTask(householdId: string, area: TaskArea = 'chores') {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: TaskInput & { id?: string }) => {
      const { id, ...fields } = input
      const { error } = id
        ? await supabase.from('tasks').update(fields).eq('id', id)
        : await supabase.from('tasks').insert({ ...fields, household_id: householdId, area })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all(householdId) }),
  })
}

/** Add several tasks at once (the starter list). */
export function useAddTasks(householdId: string, area: TaskArea = 'chores') {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (inputs: TaskInput[]) => {
      const { error } = await supabase
        .from('tasks')
        .insert(inputs.map((t) => ({ ...t, household_id: householdId, area })))
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all(householdId) }),
  })
}

/** Hide a task from lists. Its history stays. */
export function useArchiveTask(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await supabase.from('tasks').update({ active: false }).eq('id', taskId)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all(householdId) }),
  })
}
