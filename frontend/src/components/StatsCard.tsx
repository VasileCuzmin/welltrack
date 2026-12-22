import { useId, type ReactNode } from 'react';
import { useUserStats } from '../hooks/useUserStats';
import type { UserStats } from '../types/stats';
import { describeMood, formatDayRange, formatNumber, pluralize } from '../utils/format';

/** The "Your Stats" card on the dashboard: streak, mood, top symptoms and totals. */
export function StatsCard() {
  const state = useUserStats();
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={state.status === 'loading'}
      className="ring-sage-200 rounded-2xl bg-white p-5 ring-1"
    >
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="text-lg font-semibold text-stone-800">
          Your Stats
        </h2>
        {state.status === 'success' && (
          <p className="text-sm text-stone-500">
            Last {state.stats.period.days} days ·{' '}
            {formatDayRange(state.stats.period.from, state.stats.period.to)}
          </p>
        )}
      </div>

      {state.status === 'loading' && <StatsSkeleton />}
      {state.status === 'error' && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200"
        >
          <p>
            {state.error.status === 0
              ? state.error.message
              : "We couldn't load your stats. Please try again."}
          </p>
          <button
            type="button"
            onClick={state.retry}
            className="mt-3 min-h-11 rounded-xl bg-white px-4 font-medium text-red-800 ring-1 ring-red-200 hover:bg-red-100"
          >
            Try again
          </button>
        </div>
      )}
      {state.status === 'success' && <StatsContent stats={state.stats} />}
    </section>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-2 text-xs font-medium tracking-wide text-stone-500 uppercase">{children}</h3>
  );
}

/** A bar showing a share of the whole; the numbers next to it carry the meaning. */
function Bar({ fraction }: { fraction: number }) {
  return (
    <div aria-hidden="true" className="bg-sage-100 h-2 overflow-hidden rounded-full">
      <div className="h-full rounded-full bg-teal-400" style={{ width: `${fraction * 100}%` }} />
    </div>
  );
}

function StatsContent({ stats }: { stats: UserStats }) {
  const { mood, topSymptoms, streak, totals } = stats;
  const mostLogged = topSymptoms[0]?.count ?? 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-teal-50 p-4">
          <p className="text-3xl font-semibold text-teal-800">{formatNumber(streak.days)}</p>
          <p className="text-sm font-medium text-teal-800">day streak</p>
          <p className="mt-1 text-sm text-stone-600">
            {streak.loggedToday
              ? 'Logged today. Nice work.'
              : streak.days > 0
                ? 'Log something today to keep it going.'
                : 'Log something today to start a streak.'}
          </p>
        </div>

        <div className="bg-sage-50 rounded-xl p-4">
          {mood.average === null ? (
            <>
              <p className="text-sm font-medium text-stone-700">Average mood</p>
              <p className="mt-1 text-sm text-stone-600">No moods logged in this period yet.</p>
            </>
          ) : (
            <>
              <p className="text-3xl font-semibold text-stone-800">
                {mood.average.toFixed(1)}
                <span className="text-base font-normal text-stone-500"> / 5</span>
              </p>
              <p className="text-sm font-medium text-stone-700">
                Average mood: {describeMood(mood.average)}
              </p>
              <div className="mt-2">
                <Bar fraction={mood.average / 5} />
              </div>
              <p className="mt-1 text-sm text-stone-600">
                From {pluralize(mood.logCount, 'entry', 'entries')}
              </p>
            </>
          )}
        </div>
      </div>

      <div>
        <SectionLabel>Most logged symptoms</SectionLabel>
        {topSymptoms.length === 0 ? (
          <p className="text-sm text-stone-600">No symptoms logged in this period.</p>
        ) : (
          <ol className="space-y-3">
            {topSymptoms.map((symptom) => (
              <li key={symptom.symptomId}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span className="text-stone-800">{symptom.name}</span>
                  <span className="text-stone-500">
                    {pluralize(symptom.count, 'time', 'times')}
                  </span>
                </div>
                <Bar fraction={symptom.count / mostLogged} />
              </li>
            ))}
          </ol>
        )}
      </div>

      <div>
        <SectionLabel>All entries</SectionLabel>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ['Symptoms', totals.symptom],
              ['Moods', totals.mood],
              ['Medications', totals.medication],
              ['Habits', totals.habit],
            ] as const
          ).map(([label, count]) => (
            <div key={label} className="bg-sage-50 rounded-xl px-3 py-2">
              <dt className="text-sm text-stone-600">{label}</dt>
              <dd className="text-xl font-semibold text-stone-800">{formatNumber(count)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-sm text-stone-500">
          {pluralize(totals.all, 'entry', 'entries')} in total
        </p>
      </div>
    </div>
  );
}

/** Placeholder shapes in the layout of the loaded card, so nothing jumps when it arrives. */
function StatsSkeleton() {
  return (
    <div className="animate-pulse space-y-6" role="status">
      <span className="sr-only">Loading your stats…</span>
      <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2">
        <div className="bg-sage-100 h-28 rounded-xl" />
        <div className="bg-sage-100 h-28 rounded-xl" />
      </div>
      <div aria-hidden="true" className="space-y-3">
        {[0, 1, 2].map((row) => (
          <div key={row} className="bg-sage-100 h-6 rounded-lg" />
        ))}
      </div>
      <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((tile) => (
          <div key={tile} className="bg-sage-100 h-14 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
