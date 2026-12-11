import { lazy } from 'react'
import { Cat } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

const cats: AppModule = {
  id: 'cats',
  label: 'Cats',
  path: '/cats',
  icon: Cat,
  Screen: lazy(() => import('./index')),
  HomeBanner: lazy(() => import('./HomeBanners')),
  enabled: true,
}
export default cats
