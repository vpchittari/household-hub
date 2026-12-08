import type { ComponentType, LazyExoticComponent } from 'react'
import type { LucideIcon } from 'lucide-react'

/**
 * What a module (one tab) tells the app about itself. Each module has a
 * `module.ts` exporting one of these, and `app/modules.ts` lists them.
 */
export type AppModule = {
  /** Short stable id, e.g. 'chores'. */
  id: string
  /** Tab label. */
  label: string
  /** URL path: '/' for Home, otherwise e.g. '/chores'. The module owns everything under it. */
  path: string
  /** Tab icon from lucide-react (https://lucide.dev/icons). */
  icon: LucideIcon
  /** The tab's screen. Loaded only when first opened (keeps the app fast to start). */
  Screen: LazyExoticComponent<ComponentType>
  /** Optional banners shown at the top of Home, right under the greeting (e.g. due reminders). */
  HomeBanner?: LazyExoticComponent<ComponentType>
  /** Optional card shown on the Home page. */
  HomeCard?: LazyExoticComponent<ComponentType>
  /** false hides the tab and its Home card without deleting any code. */
  enabled: boolean
}
