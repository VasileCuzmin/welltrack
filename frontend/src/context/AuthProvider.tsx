import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as authService from '../services/auth';
import { hasStoredSession, onSessionEnded } from '../services/session';
import type { RegisterInput, User } from '../types/user';
import { AuthContext, type AuthContextValue, type AuthStatus } from './auth-context';

interface AuthState {
  status: AuthStatus;
  user: User | null;
}

const loggedOut: AuthState = { status: 'unauthenticated', user: null };
const loggedIn = (user: User): AuthState => ({ status: 'authenticated', user });

/** Provides the login state to the app and restores a saved session on startup. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() =>
    hasStoredSession() ? { status: 'loading', user: null } : loggedOut,
  );

  useEffect(() => {
    let active = true;
    // Also fires when a refresh fails later, e.g. after the refresh token expires.
    const unsubscribe = onSessionEnded(() => setState(loggedOut));

    if (hasStoredSession()) {
      authService
        .getCurrentUser()
        .then((user) => active && setState(loggedIn(user)))
        // If the backend is unreachable the tokens are kept, so reloading later restores them.
        .catch(() => active && setState(loggedOut));
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setState(loggedIn(await authService.login(email, password)));
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    setState(loggedIn(await authService.register(input)));
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setState(loggedOut);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, register, logout }),
    [state, login, register, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
