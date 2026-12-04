// Generates the Home Screen and favicon images from public/icon.svg.
// Run `npm run icons` after changing the logo; the PNGs are committed.
import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    // iPhone icons can't be transparent: fill the corners with the brand teal.
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#0f766e', fit: 'contain' } },
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#0f766e', fit: 'contain' } },
  },
  images: ['public/icon.svg'],
})
