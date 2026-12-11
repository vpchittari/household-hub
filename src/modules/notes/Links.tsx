import { ExternalLink } from 'lucide-react'
import { carrierOfUrl, linkLabel, safeUrl, splitLinks } from '../../core/notes/links'
import type { Note } from '../../lib/database.types'

/** What a note's link button says: "Track on UPS", or the site's name. */
export function linkText(note: Pick<Note, 'kind' | 'url'>) {
  if (!note.url) return ''
  if (note.kind === 'package') {
    const carrier = carrierOfUrl(note.url)
    return carrier && carrier !== 'Tracking' ? `Track on ${carrier}` : 'Track package'
  }
  return linkLabel(note.url)
}

/**
 * A note's link as a small pill (lists, banners) or a full-width button (the
 * note's page). Opens in Safari, outside the app. Only http(s) links are
 * ever shown.
 */
export function NoteLink({ note, size = 'pill', className = '' }: { note: Pick<Note, 'kind' | 'url'>; size?: 'pill' | 'button'; className?: string }) {
  const href = safeUrl(note.url)
  if (!href) return null
  const label = linkText(note)
  const style =
    size === 'pill'
      ? 'inline-flex min-h-8 max-w-full items-center gap-1 rounded-full bg-white px-3 text-xs font-semibold text-brand-800 ring-1 ring-stone-200'
      : 'flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 font-semibold text-brand-800 ring-1 ring-stone-300'
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${style} ${className}`}>
      <span aria-hidden>{note.kind === 'package' ? '📦' : '🔗'}</span>
      <span className="truncate">{label}</span>
      <ExternalLink aria-hidden className="size-3.5 shrink-0 opacity-60" />
    </a>
  )
}

/** Note text with its links tappable. */
export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {splitLinks(text).map((part, i) =>
        part.url ? (
          <a key={i} href={part.url} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline [overflow-wrap:anywhere]">
            {part.text}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  )
}
