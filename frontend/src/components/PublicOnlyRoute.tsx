import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { LoadingScreen } from './LoadingScreen';
import type { RedirectState } from './ProtectedRoute';

/**
 * For pages such as login that make no sense when logged in. Sends logged-in users on to the page
 * they originally asked for, or to the dashboard.
 */
export function PublicOnlyRoute() {
  const { status } = useAuth();
  const { state } = useLocation() as { state: RedirectState | null };

  if (status === 'loading') {
    return <LoadingScreen />;
  }
  if (status === 'authenticated') {
    return <Navigate to={state?.from ?? '/'} replace />;
  }
  return <Outlet />;
}
