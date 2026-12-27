import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * The Money app: runs only on your Mac (npm run money → http://localhost:4300).
 * It is not part of the Household Hub build and is never deployed.
 * It reads the same .env.local as the main app (the folder above).
 */
export default defineConfig({
  root: __dirname,
  envDir: '..',
  plugins: [react(), tailwindcss()],
  server: { port: 4300, open: true },
  preview: { port: 4300 },
  build: { outDir: '../dist-money', emptyOutDir: true },
})
