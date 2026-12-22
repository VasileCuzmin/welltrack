import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { LoadingScreen } from './LoadingScreen';

/** State passed to /login so it can return the user to the page they first asked for. */
export interface RedirectState {
  from?: { pathname: string; search: string; hash: string };
}

/** Renders the nested routes only for logged-in users; sends everyone else to /login. */
export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <LoadingScreen />;
  }
  if (status === 'unauthenticated') {
    const state: RedirectState = { from: location };
    return <Navigate to="/login" replace state={state} />;
  }
  return <Outlet />;
}
