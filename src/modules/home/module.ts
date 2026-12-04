import { lazy } from 'react'
import { House } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

const home: AppModule = {
  id: 'home',
  label: 'Home',
  path: '/',
  icon: House,
  Screen: lazy(() => import('./index')),
  enabled: true,
}
export default home
