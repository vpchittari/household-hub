import { registerSW } from 'virtual:pwa-register'

/**
 * Keeps the installed app (Add to Home Screen) on the latest deploy.
 *
 * iPhones rarely close a home-screen app for real; they just resume it. So
 * without this, an old copy could keep running for days after a fix was
 * deployed. Here we:
 *  - ask for a new version whenever the app comes back to the front, and
 *  - reload once a new version has taken over, so you're never on old code.
 */
export function keepAppUpToDate() {
  if (!('serviceWorker' in navigator)) return
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) registration.update().catch(() => {})
      }
      document.addEventListener('visibilitychange', check)
      window.addEventListener('focus', check)
      setInterval(check, 60 * 60 * 1000) // and hourly if it stays open
    },
  })
}
