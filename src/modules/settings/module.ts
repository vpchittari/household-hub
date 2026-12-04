import { lazy } from 'react'
import { Settings } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

const settings: AppModule = {
  id: 'settings',
  label: 'Settings',
  path: '/settings',
  icon: Settings,
  Screen: lazy(() => import('./index')),
  enabled: true,
}
export default settings
