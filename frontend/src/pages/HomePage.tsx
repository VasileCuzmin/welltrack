import { useAuth } from '../hooks/useAuth';

/** Placeholder until the dashboard is built in task 2.5. */
export function HomePage() {
  const { user } = useAuth();

  return (
    <div className="space-y-2">
      <p className="text-xl font-semibold text-stone-800">Welcome, {user?.displayName}</p>
      <p className="text-stone-600">The dashboard is built in task 2.5.</p>
    </div>
  );
}
