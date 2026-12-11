/**
 * A small picture icon (the cat care art), sized like an emoji bubble.
 * Decorative: the name next to it says what it is.
 */
export function ArtIcon({ src, size = 40, className = '' }: { src: string; size?: number; className?: string }) {
  return <img src={src} alt="" aria-hidden width={size} height={size} draggable={false} className={`shrink-0 object-contain select-none ${className}`} style={{ width: size, height: size }} />
}
