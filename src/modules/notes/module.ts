import { lazy } from 'react'
import { NotebookPen } from 'lucide-react'
import type { AppModule } from '../../app/moduleTypes'

const notes: AppModule = {
  id: 'notes',
  label: 'Notes',
  path: '/notes',
  icon: NotebookPen,
  Screen: lazy(() => import('./index')),
  HomeBanner: lazy(() => import('./HomeBanners')),
  enabled: true,
}
export default notes
