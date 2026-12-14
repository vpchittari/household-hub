import type { AppModule } from './moduleTypes'
import home from '../modules/home/module'
import chores from '../modules/chores/module'
import kitchen from '../modules/kitchen/module'
import notes from '../modules/notes/module'
import cats from '../modules/cats/module'
import settings from '../modules/settings/module'
import cycle from '../modules/cycle/module'

/**
 * Every module, in tab-bar order (modules with `tab: false`, like Cycle, have no tab). To add a tab: create src/modules/<id>/ with a
 * module.ts, then add one line here. To hide one: set enabled: false in its
 * module.ts.
 */
export const allModules: AppModule[] = [home, notes, chores, cats, kitchen, settings, cycle]

export const enabledModules = allModules.filter((m) => m.enabled)
