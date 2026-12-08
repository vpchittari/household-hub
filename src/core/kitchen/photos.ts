import { supabase } from '../../lib/supabase'

export { shrinkPhoto } from '../../lib/photos'

/**
 * Food photos live in the private "food-photos" storage bucket at
 *   <household id>/<item id>/<timestamp>.jpg
 * Each new photo gets a new name, so phones never show an old cached one,
 * and the previous photo is deleted.
 */
export const PHOTO_BUCKET = 'food-photos'

export async function uploadFoodPhoto(householdId: string, itemId: string, photo: Blob): Promise<string> {
  const path = `${householdId}/${itemId}/${Date.now()}.jpg`
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, photo, { contentType: 'image/jpeg' })
  if (error) throw error
  return path
}

/** Best effort: a leftover old photo is harmless, so failures are ignored. */
export async function deleteFoodPhotos(paths: (string | null | undefined)[]): Promise<void> {
  const real = paths.filter((p): p is string => !!p)
  if (real.length) await supabase.storage.from(PHOTO_BUCKET).remove(real)
}
