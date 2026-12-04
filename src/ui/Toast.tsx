import { useEffect } from 'react'

type Props = {
  message: string
  actionLabel?: string
  onAction?: () => void
  onClose: () => void
  /** How long it stays, in ms. */
  duration?: number
}

/** A short message above the tab bar, with an optional action such as Undo. */
export function Toast({ message, actionLabel, onAction, onClose, duration = 8000 }: Props) {
  useEffect(() => {
    const timer = setTimeout(onClose, duration)
    return () => clearTimeout(timer)
  }, [onClose, duration])

  return (
    <div
      role="status"
      className="fixed inset-x-4 z-20 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-stone-900 px-4 py-3 text-sm text-white shadow-lg"
      style={{ bottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}
    >
      <span>{message}</span>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="font-semibold text-brand-100 underline">
          {actionLabel}
        </button>
      )}
    </div>
  )
}
