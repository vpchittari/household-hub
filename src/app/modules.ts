import type { AppModule } from './moduleTypes'
import home from '../modules/home/module'
import chores from '../modules/chores/module'
import kitchen from '../modules/kitchen/module'
import notes from '../modules/notes/module'
import cats from '../modules/cats/module'
import settings from '../modules/settings/module'

/**
 * Every tab, in tab-bar order. To add a tab: create src/modules/<id>/ with a
 * module.ts, then add one line here. To hide one: set enabled: false in its
 * module.ts.
 */
export const allModules: AppModule[] = [home, notes, chores, cats, kitchen, settings]

export const enabledModules = allModules.filter((m) => m.enabled)
