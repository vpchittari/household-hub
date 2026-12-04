import { lazy } from 'react'
import { ListChecks } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

const chores: AppModule = {
  id: 'chores',
  label: 'Chores',
  path: '/chores',
  icon: ListChecks,
  Screen: lazy(() => import('./index')),
  HomeCard: lazy(() => import('./HomeCard')),
  enabled: true,
}
export default chores
