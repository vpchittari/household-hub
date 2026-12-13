import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addWeeks, startOfWeek } from 'date-fns'
import { supabase } from '../../lib/supabase'
import type { Database, Task, TaskArea, TaskWithStatus } from '../../lib/database.types'
import { WEEK_STARTS_ON, type LoggedChore } from './stats'

/**
 * Data access for repeating tasks. Chores use area 'chores'; cat care uses
 * 'cats' (and shows on the Chores tab too: see CHORE_AREAS), medicine 'meds'.
 *
 * After any change we invalidate ['tasks', householdId], which refreshes
 * every list and card that shows tasks (Chores tab, Home card…).
 */

export const taskKeys = {
  all: (householdId: string) => ['tasks', householdId] as const,
  list: (householdId: string, areas: TaskArea | TaskArea[]) => ['tasks', householdId, [areas].flat().join(',')] as const,
  log: (householdId: string, weeks: number) => ['tasks', householdId, 'log', weeks] as const,
}

/** What the Chores tab (and its Home card) lists: house chores plus cat care chores. */
export const CHORE_AREAS: TaskArea[] = ['chores', 'cats']

export type TaskInput = Pick<
  Database['public']['Tables']['tasks']['Insert'],
  | 'title'
  | 'icon'
  | 'interval_value'
  | 'interval_unit'
  | 'effort'
  | 'est_minutes'
  | 'time_of_day'
  | 'show_banner'
  | 'notes'
  | 'interval_max'
  | 'care'
  | 'pet_id'
>

/** Active tasks in an area (or several), each with when it was last done and by whom. */
export function useTasks(householdId: string, area: TaskArea | TaskArea[] = 'chores') {
  return useQuery({
    queryKey: taskKeys.list(householdId, area),
    queryFn: async (): Promise<TaskWithStatus[]> => {
      const areas = [area].flat()
      const { data, error } = await supabase
        .from('task_status')
        .select('*')
        .eq('household_id', householdId)
        .in('area', areas)
        .eq('active', true)
      if (error) throw error
      return data
    },
  })
}

/**
 * Log that a task was done: by whom, and when (now unless `doneAt` says
 * otherwise, e.g. "I did it this morning"). Returns the new completion's id
 * (for Undo).
 */
export function useCompleteTask(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { taskId: string; memberId: string; doneAt?: Date }) => {
      const { data, error } = await supabase
        .from('task_completions')
        .insert({
          household_id: householdId,
          task_id: input.taskId,
          member_id: input.memberId,
          ...(input.doneAt ? { done_at: input.doneAt.toISOString() } : {}),
        })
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

export type ChoreLogTask = Pick<Task, 'id' | 'title' | 'icon' | 'care' | 'effort' | 'area' | 'active'>

/**
 * The chore log: every chore done in this week and the `weeks - 1` before it
 * (house chores and cat care; medicine doses aren't chores), plus the chores
 * themselves, including deleted ones so old entries still have a name.
 */
export function useChoreLog(householdId: string, weeks = 4) {
  return useQuery({
    queryKey: taskKeys.log(householdId, weeks),
    queryFn: async (): Promise<{ logs: LoggedChore[]; tasks: Map<string, ChoreLogTask> }> => {
      const since = addWeeks(startOfWeek(new Date(), { weekStartsOn: WEEK_STARTS_ON }), -(weeks - 1))
      const [tasks, logs] = await Promise.all([
        supabase.from('tasks').select('id, title, icon, care, effort, area, active').eq('household_id', householdId).in('area', CHORE_AREAS),
        supabase
          .from('task_completions')
          .select('id, task_id, member_id, done_at')
          .eq('household_id', householdId)
          .gte('done_at', since.toISOString())
          .order('done_at', { ascending: false })
          .limit(2000),
      ])
      if (tasks.error) throw tasks.error
      if (logs.error) throw logs.error
      const byId = new Map(tasks.data.map((t) => [t.id, t]))
      return { logs: logs.data.filter((l) => byId.has(l.task_id)), tasks: byId }
    },
  })
}

/** Fix who did a chore (from the chore log). */
export function useReassignCompletion(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, memberId }: { id: string; memberId: string }) => {
      const { error } = await supabase.from('task_completions').update({ member_id: memberId }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all(householdId) }),
  })
}
