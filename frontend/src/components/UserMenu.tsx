import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { initials } from '../utils/initials';

/** The avatar button in the header and the account menu it opens. */
export function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Close on a click elsewhere, or on Escape, which also returns focus to the button.
  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) {
    return null;
  }

  // Logging out sends the user to /login through the route guard.
  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="bg-sage-200 text-sage-800 hover:bg-sage-300 flex size-11 items-center justify-center rounded-full text-sm font-semibold focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:outline-none"
      >
        <span aria-hidden="true">{initials(user.displayName)}</span>
      </button>

      {open && (
        <div
          id={menuId}
          role="group"
          aria-label="Account"
          className="ring-sage-200 absolute right-0 z-20 mt-2 w-64 rounded-2xl bg-white p-2 shadow-lg ring-1"
        >
          <div className="border-sage-100 border-b px-3 pt-1 pb-3">
            <p className="truncate font-medium text-stone-800">{user.displayName}</p>
            <p className="truncate text-sm text-stone-500">{user.email}</p>
          </div>
          <ul className="pt-2">
            <li>
              <Link
                to="/settings"
                onClick={() => setOpen(false)}
                className="hover:bg-sage-50 flex min-h-11 items-center rounded-xl px-3 text-stone-700"
              >
                Settings
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="hover:bg-sage-50 flex min-h-11 w-full items-center rounded-xl px-3 text-left text-stone-700 disabled:opacity-60"
              >
                {loggingOut ? 'Logging out…' : 'Log out'}
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
