import { lazy } from 'react'
import { Moon } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

/** Cycle tracking: a card at the bottom of Home, and the /cycle page. No tab of its own. */
const cycle: AppModule = {
  id: 'cycle',
  label: 'Cycle',
  path: '/cycle',
  icon: Moon,
  Screen: lazy(() => import('./index')),
  HomeFooter: lazy(() => import('./CycleCard')),
  tab: false,
  enabled: true,
}
export default cycle
