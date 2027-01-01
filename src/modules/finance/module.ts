import { lazy } from 'react'
import { Wallet } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

const finance: AppModule = {
  id: 'finance',
  label: 'Finance',
  path: '/finance',
  icon: Wallet,
  Screen: lazy(() => import('./index')),
  HomeBanner: lazy(() => import('./HomeBanner')),
  enabled: true,
}
export default finance
