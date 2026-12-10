import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

// Full-width segmented tabs on phones; 44px-tall touch targets until desktop widths.
const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-sm font-semibold transition sm:flex-none lg:h-9 ${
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
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:px-6 sm:py-3 2xl:max-w-7xl">
          <Logo />
          <nav
            aria-label="Main"
            className="order-last -mx-1 flex w-[calc(100%+0.5rem)] gap-1 rounded-full bg-surface-2/60 p-1 sm:order-none sm:mx-0 sm:w-auto sm:bg-transparent sm:p-0"
          >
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
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <span className="hidden text-right text-sm leading-tight md:block">
              <span className="block font-semibold">{user?.name}</span>
              <span className="block font-mono text-xs uppercase text-muted">{user?.role}</span>
            </span>
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              className="h-10 rounded-full px-3 text-sm font-semibold text-muted transition hover:bg-surface-2 hover:text-ink"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12 2xl:max-w-7xl">
        <Outlet />
      </main>
    </div>
  );
}
