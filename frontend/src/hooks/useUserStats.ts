import { useCallback, useEffect, useState } from 'react';
import { toApiError, type ApiError } from '../services/api';
import { getUserStats } from '../services/stats';
import type { UserStats } from '../types/stats';

export type UserStatsState =
  | { status: 'loading' }
  | { status: 'success'; stats: UserStats }
  | { status: 'error'; error: ApiError };

/**
 * Loads the user's statistics when the component mounts.
 * @returns The request's state, and `retry` to load again after an error
 */
export function useUserStats(): UserStatsState & { retry: () => void } {
  const [state, setState] = useState<UserStatsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Ignores a response that arrives after unmounting or after a newer attempt started.
    let current = true;
    getUserStats().then(
      (stats) => current && setState({ status: 'success', stats }),
      (error: unknown) => current && setState({ status: 'error', error: toApiError(error) }),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  return { ...state, retry };
}
