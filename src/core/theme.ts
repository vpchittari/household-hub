/**
 * Light or dark. Each phone remembers its own choice; "system" follows the
 * phone's setting (and changes with it, e.g. at sunset). The class on <html>
 * is set before the app draws (index.html), so there's no flash.
 */
export type Theme = 'light' | 'dark' | 'system'
const KEY = 'theme'

export const savedTheme = (): Theme => {
  const t = localStorage.getItem(KEY)
  return t === 'light' || t === 'dark' ? t : 'system'
}

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches

export function applyTheme(theme: Theme = savedTheme()) {
  const dark = theme === 'dark' || (theme === 'system' && systemDark())
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141211' : '#fafaf9')
}

export function setTheme(theme: Theme) {
  if (theme === 'system') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, theme)
  applyTheme(theme)
}

/** Follow the phone when it switches between light and dark. */
export function watchSystemTheme() {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme())
}
