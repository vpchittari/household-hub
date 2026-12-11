import { useRef, useState, type ReactNode } from 'react'
import { shrinkPhoto } from '../lib/photos'

/**
 * A button that opens the iPhone's "Take Photo / Photo Library" menu, then
 * hands back the photo already shrunk to about 100 KB. `square` crops it
 * square and smaller (for people's and cats' pictures).
 */
export function PhotoPicker({
  onPick,
  children,
  className = '',
  label,
  square = false,
}: {
  onPick: (photo: Blob) => void
  children: ReactNode
  className?: string
  label: string
  square?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  return (
    <>
      <button type="button" aria-label={label} className={className} disabled={working} onClick={() => input.current?.click()}>
        {working ? <span className="text-xs text-stone-500">…</span> : children}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // so picking the same photo again still counts
          if (!file) return
          setWorking(true)
          setProblem(null)
          try {
            onPick(square ? await shrinkPhoto(file, 360, 0.8, true) : await shrinkPhoto(file))
          } catch {
            setProblem("Couldn't read that photo. Try another one.")
          } finally {
            setWorking(false)
          }
        }}
      />
      {problem && <span className="block text-xs text-rose-700">{problem}</span>}
    </>
  )
}
