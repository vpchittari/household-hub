import { useId } from 'react'

/**
 * A labelled dollar amount box with the decimal keypad. The text is kept as
 * typed (parse it with `parseMoney` from core/meals/plan).
 */
export function MoneyField({ label, value, onChange, hint, invalid = false }: { label: string; value: string; onChange: (text: string) => void; hint?: string; invalid?: boolean }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-stone-700">
        {label}
      </label>
      <div className={`flex min-h-11 items-center rounded-xl border bg-white px-3 focus-within:ring-2 focus-within:ring-brand-100 ${invalid ? 'border-rose-400' : 'border-stone-300 focus-within:border-brand-600'}`}>
        <span aria-hidden className="mr-1 text-stone-500">
          $
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ''))}
          className="w-full bg-transparent text-base font-semibold text-stone-900 placeholder:font-normal placeholder:text-stone-400 focus:outline-none"
        />
      </div>
      {invalid ? <p className="mt-1 text-sm text-rose-700">Type an amount like 42.50</p> : hint && <p className="mt-1 text-sm text-stone-500">{hint}</p>}
    </div>
  )
}
