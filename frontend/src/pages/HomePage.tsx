import { StatsCard } from '../components/StatsCard';
import { useAuth } from '../hooks/useAuth';

/** The dashboard. Today's log and quick-add buttons come with the rest of task 2.5. */
export function HomePage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <p className="text-xl font-semibold text-stone-800">Welcome, {user?.displayName}</p>
      <StatsCard />
    </div>
  );
}
