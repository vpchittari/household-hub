import { lazy } from 'react'
import { Refrigerator } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

const kitchen: AppModule = {
  id: 'kitchen',
  label: 'Kitchen',
  path: '/kitchen',
  icon: Refrigerator,
  Screen: lazy(() => import('./index')),
  HomeCard: lazy(() => import('./HomeCard')),
  // Reached from its Home card (and the side bar on wide screens), to leave room in the tab bar for Calendar.
  tab: false,
  rail: true,
  enabled: true,
}
export default kitchen
