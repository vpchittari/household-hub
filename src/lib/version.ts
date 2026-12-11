declare const __APP_VERSION__: string | undefined

/** The app's version, from package.json (set at build time in vite.config.ts). */
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'
