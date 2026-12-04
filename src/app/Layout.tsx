import { Suspense } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { enabledModules } from './modules'

/**
 * The frame around every screen once you're in: the screen on top, the tab
 * bar at the bottom. Tabs come from the module registry (app/modules.ts).
 */
export function Layout() {
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <main className="space-y-4 px-4 pt-4 pb-28">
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
      className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white/95 backdrop-blur"
      // Keeps the tabs above the iPhone home bar.
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-md">
        {enabledModules.map(({ id, label, path, icon: Icon }) => (
          <li key={id} className="flex-1">
            <NavLink
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                  isActive ? 'text-brand-700' : 'text-stone-500'
                }`
              }
            >
              <Icon aria-hidden className="size-6" strokeWidth={1.75} />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
