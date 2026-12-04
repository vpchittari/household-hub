import { NavLink, Outlet } from 'react-router-dom'

/**
 * The frame around every screen once you're in.
 * Week 2 replaces this simple top bar with a bottom tab bar fed by the
 * module registry.
 */
export function Layout() {
  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-brand-50 text-brand-800' : 'text-stone-600'}`
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <header className="flex items-center justify-between px-4 pt-4 pb-2">
        <span className="font-bold">Household Hub</span>
        <nav className="flex gap-1">
          <NavLink to="/" end className={link}>
            Home
          </NavLink>
          <NavLink to="/settings" className={link}>
            Settings
          </NavLink>
        </nav>
      </header>
      <main className="space-y-4 px-4 pb-10">
        <Outlet />
      </main>
    </div>
  )
}
