import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase'

/**
 * Shrink a phone photo (often 3–5 MB) to a JPEG of at most 900 px on its
 * longest side, about 100 KB. Drawing through an <img> keeps the photo the
 * right way up. With `square`, the middle of the photo is cut out square
 * (for people's and cats' pictures).
 */
export async function shrinkPhoto(file: Blob, maxSide = 900, quality = 0.78, square = false): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const sw = square ? side : img.naturalWidth
    const sh = square ? side : img.naturalHeight
    const scale = Math.min(1, maxSide / Math.max(sw, sh))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(sw * scale)
    canvas.height = Math.round(sh * scale)
    canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that photo."))), 'image/jpeg', quality),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Shrink a receipt photo so its text stays readable: at most 1100 px wide and
 * 2600 px tall (a long, thin receipt keeps its height), about 200–400 KB.
 */
export async function shrinkReceipt(file: Blob, maxWidth = 1100, maxHeight = 2600, quality = 0.8): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight)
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

/**
 * Temporary links to show private photos from a storage bucket, made in one
 * request for a whole screen. Links last an hour; they're refreshed after 50
 * minutes. Returns { path: url }.
 */
export function useSignedPhotoUrls(bucket: string, paths: (string | null | undefined)[]) {
  const real = [...new Set(paths.filter((p): p is string => !!p))].sort()
  return useQuery({
    queryKey: ['photo-urls', bucket, ...real],
    enabled: real.length > 0,
    staleTime: 50 * 60 * 1000,
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrls(real, 60 * 60)
      if (error) throw error
      return Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]))
    },
  })
}
