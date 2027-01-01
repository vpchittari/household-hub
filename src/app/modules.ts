import type { AppModule } from './moduleTypes'
import home from '../modules/home/module'
import chores from '../modules/chores/module'
import kitchen from '../modules/kitchen/module'
import notes from '../modules/notes/module'
import cats from '../modules/cats/module'
import settings from '../modules/settings/module'
import cycle from '../modules/cycle/module'
import meals from '../modules/meals/module'
import finance from '../modules/finance/module'
import calendar from '../modules/calendar/module'

/**
 * Every module, in tab-bar order (modules with `tab: false`, like Meals and Cycle, have no tab). Home shows their cards in this order too. To add a tab: create src/modules/<id>/ with a
 * module.ts, then add one line here. To hide one: set enabled: false in its
 * module.ts.
 */
export const allModules: AppModule[] = [home, calendar, notes, meals, chores, cats, kitchen, finance, settings, cycle]

export const enabledModules = allModules.filter((m) => m.enabled)
