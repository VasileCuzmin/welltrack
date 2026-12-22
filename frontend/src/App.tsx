import { Navigate, Route, Routes } from 'react-router';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PublicOnlyRoute } from './components/PublicOnlyRoute';
import { HomePage } from './pages/HomePage';
import { PlaceholderPage } from './pages/PlaceholderPage';

/** The app's routes. Needs a router and AuthProvider above it; see main.tsx. */
export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<PlaceholderPage title="Log in" task="2.3" />} />
        <Route path="/register" element={<PlaceholderPage title="Create account" task="2.3" />} />
        <Route
          path="/forgot-password"
          element={<PlaceholderPage title="Forgot password" task="2.3" />}
        />
      </Route>
      {/* Open whether or not someone is logged in, since the link arrives by email. */}
      <Route
        path="/reset-password"
        element={<PlaceholderPage title="Reset password" task="2.3" />}
      />

      <Route element={<ProtectedRoute />}>
        <Route index element={<HomePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
