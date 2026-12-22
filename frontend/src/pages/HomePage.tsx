import { useAuth } from '../hooks/useAuth';

/** Placeholder until the dashboard is built in task 2.5. */
export function HomePage() {
  const { user, logout } = useAuth();

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-3xl font-semibold text-teal-700">WellTrack</h1>
      <p className="text-sage-700">Welcome, {user?.displayName}.</p>
      <button
        type="button"
        onClick={() => void logout()}
        className="bg-sage-200 text-sage-800 hover:bg-sage-300 rounded-lg px-4 py-2"
      >
        Log out
      </button>
    </main>
  );
}
