import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost'

const styles: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 disabled:bg-stone-300',
  secondary: 'bg-white text-stone-900 ring-1 ring-stone-300 hover:bg-stone-100 disabled:text-stone-400',
  ghost: 'text-brand-700 hover:bg-brand-50 disabled:text-stone-400',
}

/** Button classes, also used to make a <Link> look like a button. */
export function buttonClass(variant: Variant = 'primary', extra = ''): string {
  return `inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-4 text-base font-semibold transition-colors ${styles[variant]} ${extra}`
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }

/** The app's one button. `busy` disables it and shows "Working…" while a request runs. */
export function Button({ variant = 'primary', busy = false, className = '', children, disabled, ...rest }: Props) {
  return (
    <button {...rest} disabled={disabled || busy} className={buttonClass(variant, className)}>
      {busy ? 'Working…' : children}
    </button>
  )
}
