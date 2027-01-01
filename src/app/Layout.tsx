import { Suspense } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { enabledModules } from './modules'

/**
 * The frame around every screen once you're in. On a phone: the screen on
 * top, the tab bar at the bottom. On a wide screen (iPad, computer): the tabs
 * become a side bar, and most screens stay a phone-width column, except
 * modules marked `wide` (the calendar dashboard), which use the whole width.
 * Tabs come from the module registry (app/modules.ts).
 */
export function Layout() {
  const { pathname } = useLocation()
  const wide = enabledModules.some((m) => m.wide && pathname.startsWith(m.path))
  return (
    <div className="min-h-dvh lg:pl-56">
      <SideBar />
      <main className={`space-y-4 px-4 pt-4 pb-28 lg:pb-8 ${wide ? 'mx-auto max-w-md lg:max-w-none lg:px-6' : 'mx-auto max-w-md'}`}>
        <Suspense fallback={<p className="py-10 text-center text-stone-500">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <TabBar />
    </div>
  )
}

function TabBar() {
  return (
    <nav
      aria-label="Tabs"
      className="fixed inset-x-0 bottom-0 z-10 rounded-t-3xl border-t border-stone-900/5 bg-white/95 shadow-[0_-4px_16px_-8px_rgb(120_90_50/0.15)] backdrop-blur lg:hidden"
      // Keeps the tabs above the iPhone home bar.
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-md">
        {enabledModules.filter((m) => m.tab !== false).map(({ id, label, path, icon: Icon }) => (
          <li key={id} className="flex-1">
            <NavLink
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `group flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  isActive ? 'text-brand-700' : 'text-stone-500'
                }`
              }
            >
              {/* The active tab's icon sits in a soft pill. */}
              <span className="rounded-full px-4 py-0.5 transition-colors group-aria-[current=page]:bg-brand-100">
                <Icon aria-hidden className="size-6" strokeWidth={1.75} />
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Wide screens: the tabs down the left, plus Kitchen and Settings. */
function SideBar() {
  const shown = enabledModules.filter((m) => m.tab !== false || m.rail)
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold ${isActive ? 'bg-white text-brand-700 shadow-soft' : 'text-stone-600 hover:bg-white/60'}`
  return (
    <nav aria-label="Side bar" className="fixed inset-y-0 left-0 z-10 hidden w-56 flex-col gap-1 border-r border-stone-900/5 bg-stone-100/70 px-3 py-5 lg:flex" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1.25rem)' }}>
      {shown
        .filter((m) => m.id !== 'settings')
        .map(({ id, label, path, icon: Icon }) => (
          <NavLink key={id} to={path} end={path === '/'} className={link}>
            <Icon aria-hidden className="size-5" strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
      {shown
        .filter((m) => m.id === 'settings')
        .map(({ id, label, path, icon: Icon }) => (
          <NavLink key={id} to={path} className={(a) => `${link(a)} mt-auto`}>
            <Icon aria-hidden className="size-5" strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
    </nav>
  )
}
