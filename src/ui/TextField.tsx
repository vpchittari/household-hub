import { useId, type InputHTMLAttributes } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }

/**
 * A labelled text input. Font size is 16px or more on purpose: smaller inputs
 * make iPhone Safari zoom in when you tap them.
 */
export function TextField({ label, hint, className = '', ...rest }: Props) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-stone-700">
        {label}
      </label>
      <input
        id={id}
        {...rest}
        className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
      />
      {hint && <p className="mt-1 text-sm text-stone-500">{hint}</p>}
    </div>
  )
}
