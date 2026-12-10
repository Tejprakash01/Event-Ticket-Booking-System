import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3.5 py-2 text-sm font-semibold transition ${
    isActive ? 'bg-ink text-bg' : 'text-muted hover:text-ink'
  }`;

/** Signed-in shell: header with navigation, user menu and theme toggle. */
export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-bg"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          <Logo />
          <nav aria-label="Main" className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
            <NavLink to="/" end className={navClass}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={navClass}>
              My bookings
            </NavLink>
            {user?.role === 'ADMIN' && (
              <NavLink to="/admin" className={navClass}>
                Admin
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-right text-sm leading-tight md:block">
              <span className="block font-semibold">{user?.name}</span>
              <span className="block font-mono text-xs uppercase text-muted">{user?.role}</span>
            </span>
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              className="rounded-full px-3 py-2 text-sm font-semibold text-muted transition hover:text-ink"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
    </div>
  );
}
