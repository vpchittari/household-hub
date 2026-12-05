import type { ReactNode } from 'react'

/** A round white panel with an optional heading. Most screens are a stack of these. */
export function Card({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl bg-white p-4 shadow-soft ring-1 ring-stone-900/5 ${className}`}>
      {title && <h2 className="mb-3 text-base font-bold text-stone-900">{title}</h2>}
      {children}
    </section>
  )
}
