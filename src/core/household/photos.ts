import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useSignedPhotoUrls } from '../../lib/photos'
import { householdKeys } from './hooks'

/**
 * Real photos for people and cats, used instead of their emoji or drawn cat
 * face. They live in the private "profile-photos" bucket at
 *   <household id>/<members|pets>/<id>/<timestamp>-<random>.jpg
 * Each new photo gets a new name (so phones never show an old cached one) and
 * the previous one is deleted. See supabase/migrations/20261213000001_profile_photos.sql.
 */
export const PROFILE_BUCKET = 'profile-photos'

type Who = { table: 'members' | 'pets'; id: string; photo_path: string | null }

/** A temporary link to show one photo (cached, so a screen full of the same faces is one request each). */
export function useProfilePhotoUrl(path: string | null | undefined): string | undefined {
  const urls = useSignedPhotoUrls(PROFILE_BUCKET, [path])
  return path ? urls.data?.[path] : undefined
}

/** Set a new photo (a square, shrunk Blob from PhotoPicker), or `null` to go back to the emoji / cat face. */
export function useSetProfilePhoto(householdId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ who, photo }: { who: Who; photo: Blob | null }) => {
      let photo_path: string | null = null
      if (photo) {
        photo_path = `${householdId}/${who.table}/${who.id}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.jpg`
        const { error } = await supabase.storage.from(PROFILE_BUCKET).upload(photo_path, photo, { contentType: 'image/jpeg' })
        if (error) throw error
      }
      const { error } = await supabase.from(who.table).update({ photo_path }).eq('id', who.id)
      if (error) throw error
      // Best effort: a leftover old photo is harmless.
      if (who.photo_path) await supabase.storage.from(PROFILE_BUCKET).remove([who.photo_path])
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: householdKeys.members(householdId) })
      queryClient.invalidateQueries({ queryKey: householdKeys.pets(householdId) })
      queryClient.invalidateQueries({ queryKey: ['membership'] })
    },
  })
}
