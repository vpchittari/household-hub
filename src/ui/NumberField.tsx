import { useId, useState, type InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'min' | 'max'> & {
  value: number | null
  onChange: (value: number | null) => void
  min: number
  max: number
  /** Empty is allowed (and means null). Otherwise empty goes back to the last number when you leave the box. */
  optional?: boolean
}

const parse = (text: string): number | null => (text.trim() === '' ? null : Number.isInteger(Number(text)) ? Number(text) : NaN)

/**
 * The text you type is kept as typed, so you can clear the box and type a
 * new number (clearing "1" and typing "2" gives 2, not 12). The number is
 * passed on as soon as it's valid; leaving the box tidies it up (too big or
 * too small is brought into range, empty goes back unless `optional`).
 */
function useNumberDraft({ value, onChange, min, max, optional }: Pick<Props, 'value' | 'onChange' | 'min' | 'max' | 'optional'>) {
  const format = (n: number | null) => (n === null ? '' : String(n))
  const [text, setText] = useState(format(value))
  const [seen, setSeen] = useState(value)
  // The number was changed from outside (e.g. a linked "to" box): show it.
  if (value !== seen) {
    setSeen(value)
    if (parse(text) !== value) setText(format(value))
  }
  return {
    value: text,
    onChange: (t: string) => {
      setText(t)
      const n = parse(t)
      if (n === null) {
        if (optional) onChange(null)
      } else if (!Number.isNaN(n) && n >= min && n <= max) onChange(n)
    },
    onBlur: () => {
      const n = parse(text)
      if (n === null || Number.isNaN(n)) {
        if (n === null && optional) return
        setText(format(value))
        return
      }
      const clamped = Math.max(min, Math.min(max, n))
      setText(String(clamped))
      if (clamped !== value) onChange(clamped)
    },
  }
}

/** A bare number box (style it with className). */
export function NumberInput({ value, onChange, min, max, optional, onBlur, ...rest }: Props) {
  const draft = useNumberDraft({ value, onChange, min, max, optional })
  return (
    <input
      {...rest}
      // A text box with the number keypad, not type="number": iPhones handle
      // number boxes oddly (stale values, can't clear). Only digits are kept.
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      value={draft.value}
      onChange={(e) => draft.onChange(e.target.value.replace(/[^0-9]/g, ''))}
      onBlur={(e) => {
        draft.onBlur()
        onBlur?.(e)
      }}
    />
  )
}

/** A labelled number box, styled like TextField. */
export function NumberField({ label, hint, className = '', ...rest }: Props & { label: string; hint?: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-stone-700">
        {label}
      </label>
      <NumberInput
        id={id}
        {...rest}
        className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
      />
      {hint && <p className="mt-1 text-sm text-stone-500">{hint}</p>}
    </div>
  )
}
