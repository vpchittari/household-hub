import type { ReactNode } from 'react'

type Props<T extends string> = {
  label: string
  choices: readonly T[]
  value: string | null | undefined
  onChange: (value: T) => void
  /** How to draw each choice; defaults to the text itself (an emoji). */
  render?: (choice: T) => ReactNode
  /** Accessible name for a choice; defaults to the choice itself. */
  nameOf?: (choice: T) => string
}

/** A grid of tappable icons with the selected one ringed. Used for chore icons, avatars and cat coats. */
export function EmojiPicker<T extends string>({ label, choices, value, onChange, render, nameOf }: Props<T>) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-stone-700">{label}</legend>
      <div className="grid grid-cols-8 gap-1.5">
        {choices.map((choice) => {
          const selected = choice === value
          return (
            <button
              key={choice}
              type="button"
              aria-pressed={selected}
              aria-label={nameOf ? nameOf(choice) : choice}
              onClick={() => onChange(choice)}
              className={`flex aspect-square items-center justify-center rounded-xl text-2xl transition-transform active:scale-90 ${
                selected ? 'bg-brand-100 ring-2 ring-brand-600' : 'bg-stone-100 hover:bg-stone-200'
              }`}
            >
              {render ? render(choice) : choice}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
