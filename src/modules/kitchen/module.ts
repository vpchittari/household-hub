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
  enabled: true,
}
export default kitchen
