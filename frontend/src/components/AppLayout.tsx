import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { findNavItem, navItems } from './navItems';
import { UserMenu } from './UserMenu';

const APP_NAME = 'WellTrack';

/**
 * The frame around every logged-in page: a header with the page title and account menu, a
 * sidebar on wide screens, and a bottom tab bar on narrow ones.
 */
export function AppLayout() {
  const { pathname } = useLocation();
  const title = findNavItem(pathname)?.title ?? APP_NAME;

  useEffect(() => {
    document.title = title === APP_NAME ? APP_NAME : `${title} · ${APP_NAME}`;
  }, [title]);

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-sage-200 hidden border-r bg-white md:flex md:w-60 md:shrink-0 md:flex-col">
        <p className="px-6 py-5 text-xl font-semibold text-teal-700">{APP_NAME}</p>
        <nav aria-label="Main" className="px-3">
          <ul className="space-y-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium ${
                      isActive
                        ? 'bg-teal-50 text-teal-800'
                        : 'hover:bg-sage-50 text-stone-600 hover:text-stone-800'
                    }`
                  }
                >
                  <Icon className="size-5" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="border-sage-200 sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b bg-white/95 px-4 backdrop-blur md:px-8">
          {/* Balances the avatar so the title is centered on phones, as in the wireframes. */}
          <span className="size-11 md:hidden" aria-hidden="true" />
          <h1 className="truncate text-lg font-semibold text-stone-800 md:text-xl">{title}</h1>
          <span className="hidden flex-1 md:block" />
          <UserMenu />
        </header>

        {/* Bottom padding keeps content clear of the tab bar on phones. */}
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-28 md:px-8 md:pb-10">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Main"
        className="border-sage-200 fixed inset-x-0 bottom-0 z-10 border-t bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-4">
          {navItems.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${
                    isActive ? 'text-teal-700' : 'text-stone-500 hover:text-stone-700'
                  }`
                }
              >
                <Icon className="size-6" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
