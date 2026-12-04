import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { Household, Member, Pet } from '../../lib/database.types'
import { useAuth } from '../auth/AuthProvider'

/**
 * Everything about "my household": who I am in it, who else is in it, and
 * the pets. Modules use these hooks rather than querying the tables directly.
 *
 * Data fetching uses TanStack Query: each query has a key, results are cached,
 * and after a change we "invalidate" the key so the screen refetches.
 */

export const householdKeys = {
  membership: (userId: string | undefined) => ['membership', userId] as const,
  members: (householdId: string) => ['members', householdId] as const,
  pets: (householdId: string) => ['pets', householdId] as const,
}

export type Membership = { member: Member; household: Household }

/** The logged-in person's member row and household, or null if they haven't joined one yet. */
export function useMembership() {
  const { user } = useAuth()
  return useQuery({
    queryKey: householdKeys.membership(user?.id),
    enabled: !!user,
    queryFn: async (): Promise<Membership | null> => {
      const { data: member, error } = await supabase
        .from('members')
        .select('*')
        .eq('auth_user_id', user!.id)
        .maybeSingle()
      if (error) throw error
      if (!member) return null

      const { data: household, error: householdError } = await supabase
        .from('households')
        .select('*')
        .eq('id', member.household_id)
        .single()
      if (householdError) throw householdError
      return { member, household }
    },
  })
}

export function useHouseholdMembers(householdId: string) {
  return useQuery({
    queryKey: householdKeys.members(householdId),
    queryFn: async (): Promise<Member[]> => {
      const { data, error } = await supabase
        .from('members')
        .select('*')
        .eq('household_id', householdId)
        .order('created_at')
      if (error) throw error
      return data
    },
  })
}

export function usePets(householdId: string) {
  return useQuery({
    queryKey: householdKeys.pets(householdId),
    queryFn: async (): Promise<Pet[]> => {
      const { data, error } = await supabase
        .from('pets')
        .select('*')
        .eq('household_id', householdId)
        .order('created_at')
      if (error) throw error
      return data
    },
  })
}

/** Start a new household (calls the create_household database function). */
export function useCreateHousehold() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { householdName: string; displayName: string }) => {
      const { data, error } = await supabase.rpc('create_household', {
        p_household_name: input.householdName,
        p_display_name: input.displayName,
      })
      if (error) throw error
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['membership'] }),
  })
}

/** Join an existing household with its invite code. */
export function useJoinHousehold() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { inviteCode: string; displayName: string }) => {
      const { data, error } = await supabase.rpc('join_household', {
        p_invite_code: input.inviteCode,
        p_display_name: input.displayName,
      })
      if (error) throw error
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['membership'] }),
  })
}

export function useAddPet(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; avatar?: string | null }) => {
      const { error } = await supabase
        .from('pets')
        .insert({ household_id: householdId, name: input.name.trim(), avatar: input.avatar ?? null })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: householdKeys.pets(householdId) }),
  })
}

/** Change a person's picture (or other details). */
export function useUpdateMember(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; avatar?: string | null; display_name?: string }) => {
      const { id, ...fields } = input
      const { error } = await supabase.from('members').update(fields).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: householdKeys.members(householdId) })
      queryClient.invalidateQueries({ queryKey: ['membership'] })
    },
  })
}

/** Change a pet's picture or name. */
export function useUpdatePet(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; avatar?: string | null; name?: string }) => {
      const { id, ...fields } = input
      const { error } = await supabase.from('pets').update(fields).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: householdKeys.pets(householdId) }),
  })
}

export function useRenameHousehold(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase.from('households').update({ name: name.trim() }).eq('id', householdId)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['membership'] }),
  })
}
