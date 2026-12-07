import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { FoodItem } from '../../lib/database.types'
import { deleteFoodPhotos, PHOTO_BUCKET, uploadFoodPhoto } from './photos'
import { planPutAway, type GroceryDraft } from './putAway'

/**
 * Data access for the kitchen. All food for the household is loaded in one
 * query (a home has a few hundred items at most); screens filter by place.
 */
export const foodKeys = {
  all: (householdId: string) => ['food', householdId] as const,
  photoUrls: (paths: string[]) => ['food-photo-urls', ...paths] as const,
}

export function useFoodItems(householdId: string) {
  return useQuery({
    queryKey: foodKeys.all(householdId),
    queryFn: async (): Promise<FoodItem[]> => {
      const { data, error } = await supabase.from('food_items').select('*').eq('household_id', householdId).order('name')
      if (error) throw error
      return data
    },
  })
}

/** Save a shopping trip: new items are added, things you already have are restocked. */
export function usePutAway(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ drafts, existing, boughtOn }: { drafts: GroceryDraft[]; existing: FoodItem[]; boughtOn: string }) => {
      const plan = planPutAway(drafts, existing, boughtOn)

      // Photos first, so each new row can be saved with its photo in one go.
      const inserts = await Promise.all(
        plan.inserts.map(async ({ photo, ...row }) => ({
          ...row,
          household_id: householdId,
          photo_path: photo ? await uploadFoodPhoto(householdId, row.id, photo) : null,
        })),
      )
      if (inserts.length) {
        const { error } = await supabase.from('food_items').insert(inserts)
        if (error) throw error
      }

      await Promise.all(
        plan.updates.map(async ({ id, patch, photo, oldPhoto }) => {
          const photo_path = photo ? await uploadFoodPhoto(householdId, id, photo) : undefined
          const { error } = await supabase
            .from('food_items')
            .update(photo_path ? { ...patch, photo_path } : patch)
            .eq('id', id)
          if (error) throw error
          if (photo_path) await deleteFoodPhotos([oldPhoto])
        }),
      )
      return { added: plan.inserts.length, restocked: plan.updates.length }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: foodKeys.all(householdId) }),
  })
}

type FoodPatch = Partial<Pick<FoodItem, 'name' | 'place' | 'category' | 'icon' | 'level' | 'count' | 'bought_on' | 'keeps_days' | 'notes'>>

/**
 * Change an item. The screen updates straight away (before the server
 * answers) so tapping Full → Half feels instant; if saving fails, it goes back.
 */
export function useUpdateFood(householdId: string) {
  const queryClient = useQueryClient()
  const key = foodKeys.all(householdId)
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: FoodPatch }) => {
      const { error } = await supabase.from('food_items').update(patch).eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<FoodItem[]>(key)
      queryClient.setQueryData<FoodItem[]>(key, (items) => items?.map((i) => (i.id === id ? { ...i, ...patch } : i)))
      return { before }
    },
    onError: (_error, _vars, context) => queryClient.setQueryData(key, context?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

/** Add or replace an item's photo (already shrunk). The old one is deleted. */
export function useSetFoodPhoto(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ item, photo }: { item: FoodItem; photo: Blob }) => {
      const photo_path = await uploadFoodPhoto(householdId, item.id, photo)
      const { error } = await supabase.from('food_items').update({ photo_path }).eq('id', item.id)
      if (error) throw error
      await deleteFoodPhotos([item.photo_path])
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: foodKeys.all(householdId) }),
  })
}

/** Delete an item for good, with its photo. (To keep it for next time, mark it Out instead.) */
export function useDeleteFood(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (item: FoodItem) => {
      const { error } = await supabase.from('food_items').delete().eq('id', item.id)
      if (error) throw error
      await deleteFoodPhotos([item.photo_path])
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: foodKeys.all(householdId) }),
  })
}

/**
 * Temporary links to show private photos, made in one request for a whole
 * screen. Links last an hour; they're refreshed after 50 minutes.
 */
export function usePhotoUrls(paths: (string | null)[]) {
  const real = [...new Set(paths.filter((p): p is string => !!p))].sort()
  return useQuery({
    queryKey: foodKeys.photoUrls(real),
    enabled: real.length > 0,
    staleTime: 50 * 60 * 1000,
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(real, 60 * 60)
      if (error) throw error
      return Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]))
    },
  })
}
