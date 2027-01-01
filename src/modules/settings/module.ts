import { lazy } from 'react'
import { Settings } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

const settings: AppModule = {
  id: 'settings',
  label: 'Settings',
  path: '/settings',
  icon: Settings,
  Screen: lazy(() => import('./index')),
  // Reached from the ⚙️ on Home, to leave room in the tab bar for Finance.
  tab: false,
  rail: true,
  enabled: true,
}
export default settings
