import { supabase } from '../../lib/supabase'

/**
 * Food photos live in the private "food-photos" storage bucket at
 *   <household id>/<item id>/<timestamp>.jpg
 * Each new photo gets a new name, so phones never show an old cached one,
 * and the previous photo is deleted.
 */
export const PHOTO_BUCKET = 'food-photos'

/**
 * Shrink a phone photo (often 3–5 MB) to a JPEG of at most 900 px on its
 * longest side, about 100 KB. Drawing through an <img> keeps the photo the
 * right way up.
 */
export async function shrinkPhoto(file: Blob, maxSide = 900, quality = 0.78): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that photo."))), 'image/jpeg', quality),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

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
