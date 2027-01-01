import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App'
import { keepAppUpToDate } from './app/updates'
import { applyTheme, watchSystemTheme } from './core/theme'

keepAppUpToDate()

applyTheme()
watchSystemTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
