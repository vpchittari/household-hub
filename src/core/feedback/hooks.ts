import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { supabase } from '../../lib/supabase'
import type { Feedback, FeedbackKind } from '../../lib/database.types'
import { APP_VERSION } from '../../lib/version'

/**
 * Bugs and ideas for the app, written in Settings and shared with the
 * household. Open ones can be copied as a list to hand over (for example, to
 * paste into a Claude session to get them built).
 */

const key = (householdId: string) => ['feedback', householdId] as const

export function useFeedback(householdId: string) {
  return useQuery({
    queryKey: key(householdId),
    queryFn: async (): Promise<Feedback[]> => {
      const { data, error } = await supabase
        .from('feedback')
        .select('*')
        .eq('household_id', householdId)
        .order('created_at', { ascending: false })
        .limit(500)
      if (error) throw error
      return data
    },
  })
}

/** "iOS 18.1", "Android 15", "Mac", from the browser's description of itself. */
export function deviceName(userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  const ios = userAgent.match(/(?:iPhone|CPU) OS (\d+)[_.](\d+)/)
  if (ios) return `${/iPad/.test(userAgent) ? 'iPad' : 'iPhone'} iOS ${ios[1]}.${ios[2]}`
  const android = userAgent.match(/Android (\d+(?:\.\d+)?)/)
  if (android) return `Android ${android[1]}`
  if (/Macintosh/.test(userAgent)) return 'Mac'
  if (/Windows/.test(userAgent)) return 'Windows'
  return 'Browser'
}

/** Where a bug happened, plus the app version and phone, so it can be found again. */
export const bugContext = (area: string, userAgent?: string) => [area, `v${APP_VERSION}`, deviceName(userAgent)].filter(Boolean).join(' · ')

export function useAddFeedback(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ kind, text, area }: { kind: FeedbackKind; text: string; area?: string }) => {
      const { error } = await supabase
        .from('feedback')
        .insert({ household_id: householdId, kind, text: text.trim(), context: kind === 'bug' ? bugContext(area ?? '') : `v${APP_VERSION}` })
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key(householdId) }),
  })
}

/** Mark fixed / done, or open again. Updates the screen straight away. */
export function useToggleFeedback(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (item: Feedback) => {
      const { error } = await supabase
        .from('feedback')
        .update({ done_at: item.done_at ? null : new Date().toISOString() })
        .eq('id', item.id)
      if (error) throw error
    },
    onMutate: async (item) => {
      await queryClient.cancelQueries({ queryKey: key(householdId) })
      const before = queryClient.getQueryData<Feedback[]>(key(householdId))
      queryClient.setQueryData<Feedback[]>(key(householdId), (all) =>
        all?.map((f) => (f.id === item.id ? { ...f, done_at: f.done_at ? null : new Date().toISOString() } : f)),
      )
      return { before }
    },
    onError: (_e, _v, context) => queryClient.setQueryData(key(householdId), context?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key(householdId) }),
  })
}

export function useDeleteFeedback(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('feedback').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key(householdId) }),
  })
}

/** The open items as a plain list, ready to paste somewhere. */
export function feedbackAsText(items: Feedback[], nameOf: (authUserId: string | null) => string = () => ''): string {
  const open = items.filter((f) => !f.done_at)
  const section = (kind: FeedbackKind, heading: string) => {
    const these = open.filter((f) => f.kind === kind)
    if (!these.length) return ''
    const lines = these.map((f) => {
      const who = nameOf(f.created_by)
      const meta = [who, format(new Date(f.created_at), 'MMM d'), f.kind === 'bug' ? f.context : null].filter(Boolean).join(', ')
      return `- ${f.text.replace(/\s*\n\s*/g, ' ')} (${meta})`
    })
    return `${heading}\n${lines.join('\n')}`
  }
  return [`Household Hub: bugs & ideas (v${APP_VERSION})`, section('bug', '🐞 Bugs'), section('idea', '💡 Ideas')].filter(Boolean).join('\n\n')
}
