import { lazy } from 'react'
import { CalendarDays } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

const calendar: AppModule = {
  id: 'calendar',
  label: 'Calendar',
  path: '/calendar',
  icon: CalendarDays,
  Screen: lazy(() => import('./index')),
  HomeBanner: lazy(() => import('./HomeBanner')),
  wide: true,
  enabled: true,
}
export default calendar
