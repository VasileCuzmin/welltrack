import { createContext } from 'react';
import type { RegisterInput, User } from '../types/user';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  /** `loading` while a saved session is being restored on startup. */
  status: AuthStatus;
  /** Set only when `status` is `authenticated`. */
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
