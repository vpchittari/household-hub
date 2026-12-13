/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  // The app's version (from package.json), shown in Settings and attached to bug reports.
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    tailwindcss(),
    // Makes the app installable ("Add to Home Screen") and caches the app's own
    // files so it opens instantly, even on a weak signal. Data from Supabase is
    // never cached here: it always comes fresh from the network.
    VitePWA({
      registerType: 'autoUpdate', // a new deploy takes over right away; src/app/updates.ts checks on every resume
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Household Hub',
        short_name: 'Household',
        description: 'Chores, cats, groceries and budget for our home.',
        start_url: '/',
        display: 'standalone',
        background_color: '#fafaf9',
        theme_color: '#fafaf9',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webp}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
  build: {
    // The shared bundle (React, Supabase, router) is ~530 kB raw / ~155 kB
    // gzipped, and the service worker caches it after the first visit. Each tab
    // loads separately on top. Warn only if it grows well past that.
    chunkSizeWarningLimit: 700,
  },
  test: {
    // Component tests run in a fake browser (jsdom).
    // Database tests (supabase/tests) override this to "node" at the top of the file.
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'supabase/tests/**/*.test.ts', 'supabase/functions/**/*.test.ts'],
  },
})
