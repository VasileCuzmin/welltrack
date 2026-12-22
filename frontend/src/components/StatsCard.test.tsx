import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearSession } from '../services/session';
import { fakeBackend } from '../test/fakeBackend';
import { renderApp } from '../test/renderApp';
import { describeMood, formatDayRange, pluralize } from '../utils/format';

const ROUTE = 'get /users/me/stats';
let backend: ReturnType<typeof fakeBackend>;
const user = userEvent.setup();

beforeEach(() => {
  clearSession();
  localStorage.clear();
  backend = fakeBackend();
  localStorage.setItem('welltrack.refreshToken', backend.issueSession().refreshToken);
});

const card = () => screen.getByRole('region', { name: 'Your Stats' });
const findCard = () => screen.findByRole('region', { name: 'Your Stats' });
/** Renders the dashboard and waits for the stats to load. */
async function renderLoaded() {
  renderApp('/');
  const region = await findCard();
  await within(region).findByText('day streak');
  return within(region);
}

describe('StatsCard', () => {
  it('shows a loading placeholder until the stats arrive', async () => {
    const release = backend.hold(ROUTE);
    renderApp('/');

    const region = await findCard();
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(within(region).getByRole('status')).toHaveTextContent('Loading your stats…');

    release();
    expect(await within(region).findByText('day streak')).toBeInTheDocument();
    expect(region).toHaveAttribute('aria-busy', 'false');
    expect(within(region).queryByRole('status')).not.toBeInTheDocument();
  });

  it('formats the statistics', async () => {
    const stats = await renderLoaded();

    expect(stats.getByText('Last 30 days · Nov 23 – Dec 22')).toBeInTheDocument();
    expect(stats.getByText('9')).toBeInTheDocument();
    expect(stats.getByText('Logged today. Nice work.')).toBeInTheDocument();
    expect(stats.getByText('Average mood: Good')).toBeInTheDocument();
    expect(stats.getByText('3.7')).toBeInTheDocument();
    expect(stats.getByText('From 35 entries')).toBeInTheDocument();

    const symptoms = within(stats.getByRole('list')).getAllByRole('listitem');
    expect(symptoms.map((item) => item.textContent)).toEqual([
      'Fatigue24 times',
      'Headache12 times',
      'Brain Fog1 time',
    ]);

    const totals = Object.fromEntries(
      stats.getAllByRole('term').map((term) => [term.textContent, term.nextSibling?.textContent]),
    );
    expect(totals).toEqual({ Symptoms: '1,234', Moods: '35', Medications: '1', Habits: '0' });
    expect(stats.getByText('1,270 entries in total')).toBeInTheDocument();
  });

  it('encourages logging when today is not logged yet', async () => {
    backend.stats = { ...backend.stats, streak: { days: 4, loggedToday: false } };
    const stats = await renderLoaded();
    expect(stats.getByText('Log something today to keep it going.')).toBeInTheDocument();
  });

  it('explains the empty state for a new user', async () => {
    backend.stats = {
      period: { days: 30, from: '2026-11-23', to: '2026-12-22' },
      mood: { average: null, logCount: 0 },
      topSymptoms: [],
      streak: { days: 0, loggedToday: false },
      totals: { symptom: 0, mood: 0, medication: 0, habit: 0, all: 0 },
    };
    const stats = await renderLoaded();

    expect(stats.getByText('Log something today to start a streak.')).toBeInTheDocument();
    expect(stats.getByText('No moods logged in this period yet.')).toBeInTheDocument();
    expect(stats.getByText('No symptoms logged in this period.')).toBeInTheDocument();
    expect(stats.getByText('0 entries in total')).toBeInTheDocument();
  });

  it('shows a connection error and loads again on retry', async () => {
    backend.unreachable.add(ROUTE);
    renderApp('/');

    const alert = await within(await findCard()).findByRole('alert');
    expect(alert).toHaveTextContent(/check your connection/i);

    backend.unreachable.delete(ROUTE);
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await within(card()).findByText('day streak')).toBeInTheDocument();
    expect(within(card()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a friendly message instead of a server error', async () => {
    backend.broken.add(ROUTE);
    renderApp('/');

    const alert = await within(await findCard()).findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load your stats. Please try again.");
    expect(alert).not.toHaveTextContent('Internal server error');
  });

  it('keeps the rest of the dashboard usable when stats fail', async () => {
    backend.broken.add(ROUTE);
    renderApp('/');
    await within(await findCard()).findByRole('alert');
    expect(screen.getByText('Welcome, Sam')).toBeInTheDocument();
  });
});

describe('format helpers', () => {
  it.each([
    [1, 'Very low'],
    [2.4, 'Low'],
    [2.5, 'Okay'],
    [3.66, 'Good'],
    [5, 'Great'],
  ])('describes a mood of %d as %s', (score, label) => {
    expect(describeMood(score)).toBe(label);
  });

  it('pluralizes with thousands separators', () => {
    expect(pluralize(1, 'entry', 'entries')).toBe('1 entry');
    expect(pluralize(0, 'entry', 'entries')).toBe('0 entries');
    expect(pluralize(12000, 'entry', 'entries')).toBe('12,000 entries');
  });

  it('formats day ranges without shifting days across time zones', () => {
    // Intl puts thin spaces around the dash.
    const range = (from: string, to: string) => formatDayRange(from, to).replace(/\s/g, ' ');
    expect(range('2026-11-23', '2026-12-22')).toBe('Nov 23 – Dec 22');
    expect(range('2026-12-03', '2027-01-01')).toBe('Dec 3, 2026 – Jan 1, 2027');
  });
});
