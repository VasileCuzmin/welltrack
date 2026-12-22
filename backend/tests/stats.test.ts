import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { countStreak } from '../src/services/stats.service';
import { createAuthedUser, createUser, resetDatabase } from './helpers';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

let user: Awaited<ReturnType<typeof createAuthedUser>>;
let headache: string;
let fatigue: string;

beforeEach(async () => {
  await resetDatabase();
  user = await createAuthedUser();
  const create = async (name: string) =>
    (await prisma.symptom.create({ data: { name, category: 'pain' } })).id;
  [headache, fatigue] = await Promise.all([create('Headache'), create('Fatigue')]);
});

afterAll(() => prisma.$disconnect());

const getStats = () => request(app).get('/api/users/me/stats').set(user.auth);

/** A time `days` calendar days before now; the user's time zone is UTC unless a test changes it. */
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
/** Midnight UTC that started today. */
const startOfTodayUtc = () => Date.UTC(...todayParts());
const todayParts = (): [number, number, number] => {
  const now = new Date();
  return [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()];
};
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const logMood = (moodScore: number, loggedAt = new Date(), userId = user.id) =>
  prisma.moodLog.create({ data: { userId, moodScore, loggedAt } });
const logSymptom = (symptomId: string, loggedAt = new Date(), userId = user.id) =>
  prisma.symptomLog.create({ data: { userId, symptomId, severity: 5, loggedAt } });

describe('GET /api/users/me/stats', () => {
  it('requires a token', async () => {
    const res = await request(app).get('/api/users/me/stats');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Authentication required' });
  });

  it('returns empty statistics for a user with no logs', async () => {
    const res = await getStats();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      period: {
        days: 30,
        from: isoDay(startOfTodayUtc() - 29 * DAY_MS),
        to: isoDay(startOfTodayUtc()),
      },
      mood: { average: null, logCount: 0 },
      topSymptoms: [],
      streak: { days: 0, loggedToday: false },
      totals: { symptom: 0, mood: 0, medication: 0, habit: 0, all: 0 },
    });
  });

  it('returns 401 if the account was deleted after the token was issued', async () => {
    await prisma.user.delete({ where: { id: user.id } });
    expect((await getStats()).status).toBe(401);
  });
});

describe('mood average', () => {
  it('averages the last 30 days, rounded to two decimals', async () => {
    await Promise.all([logMood(4), logMood(4, daysAgo(10)), logMood(5, daysAgo(29))]);
    const { body } = await getStats();
    expect(body.mood).toEqual({ average: 4.33, logCount: 3 });
  });

  it('starts the window at midnight 29 days ago in the user time zone', async () => {
    const windowStart = startOfTodayUtc() - 29 * DAY_MS;
    await Promise.all([logMood(5, new Date(windowStart)), logMood(1, new Date(windowStart - 1))]);
    const { body } = await getStats();
    expect(body.mood).toEqual({ average: 5, logCount: 1 });
  });

  it("ignores future entries and other users' logs", async () => {
    const other = await createUser();
    await Promise.all([
      logMood(2),
      logMood(5, new Date(Date.now() + HOUR_MS)),
      logMood(5, new Date(), other.id),
    ]);
    const { body } = await getStats();
    expect(body.mood).toEqual({ average: 2, logCount: 1 });
  });
});

describe('top symptoms', () => {
  it('counts the last 30 days, most logged first, ties by name', async () => {
    const extra = await Promise.all(
      ['Nausea', 'Anxiety', 'Back Pain', 'Insomnia', 'Dizziness'].map(
        async (name) => (await prisma.symptom.create({ data: { name, category: 'x' } })).id,
      ),
    );
    await Promise.all([
      ...[0, 1, 2].map((day) => logSymptom(fatigue, daysAgo(day))),
      ...[0, 5].map((day) => logSymptom(headache, daysAgo(day))),
      ...extra.map((id) => logSymptom(id)),
      // Old logs don't count, even enough of them to top the list.
      ...[31, 32, 33, 40].map((day) => logSymptom(extra[0]!, daysAgo(day))),
    ]);

    const { body } = await getStats();

    expect(body.topSymptoms).toEqual([
      { symptomId: fatigue, name: 'Fatigue', count: 3 },
      { symptomId: headache, name: 'Headache', count: 2 },
      { symptomId: extra[1], name: 'Anxiety', count: 1 },
      { symptomId: extra[2], name: 'Back Pain', count: 1 },
      { symptomId: extra[4], name: 'Dizziness', count: 1 },
    ]);
  });

  it("includes system symptoms and leaves out other users' logs", async () => {
    const other = await createUser();
    await Promise.all([logSymptom(headache), logSymptom(fatigue, new Date(), other.id)]);
    const { body } = await getStats();
    expect(body.topSymptoms).toEqual([{ symptomId: headache, name: 'Headache', count: 1 }]);
  });
});

describe('streak', () => {
  it('counts consecutive days with any type of log, ending today', async () => {
    const medication = await prisma.medication.create({ data: { userId: user.id, name: 'Iron' } });
    const habit = await prisma.habit.create({ data: { name: 'Walk', trackingType: 'boolean' } });
    await Promise.all([
      logMood(3),
      logSymptom(headache, daysAgo(1)),
      prisma.medicationLog.create({
        data: { userId: user.id, medicationId: medication.id, taken: true, loggedAt: daysAgo(2) },
      }),
      prisma.habitLog.create({
        data: { userId: user.id, habitId: habit.id, valueBoolean: true, loggedAt: daysAgo(3) },
      }),
      logMood(3, daysAgo(5)),
    ]);
    const { body } = await getStats();
    expect(body.streak).toEqual({ days: 4, loggedToday: true });
  });

  it('keeps a streak that ended yesterday', async () => {
    await Promise.all([logMood(3, daysAgo(1)), logMood(3, daysAgo(2))]);
    const { body } = await getStats();
    expect(body.streak).toEqual({ days: 2, loggedToday: false });
  });

  it('resets after a full day without logs', async () => {
    await logMood(3, daysAgo(2));
    const { body } = await getStats();
    expect(body.streak).toEqual({ days: 0, loggedToday: false });
  });

  it('uses the user time zone for day boundaries', async () => {
    // Kiritimati is UTC+14 with no daylight saving, so its days start 14 hours before UTC's.
    await prisma.user.update({ where: { id: user.id }, data: { timezone: 'Pacific/Kiritimati' } });
    const local = new Date(Date.now() + 14 * HOUR_MS);
    const localMidnight =
      Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - 14 * HOUR_MS;
    await Promise.all([
      logMood(3, new Date(localMidnight + 60_000)),
      logMood(3, new Date(localMidnight - 60_000)),
    ]);

    const { body } = await getStats();

    expect(body.streak).toEqual({ days: 2, loggedToday: true });
    expect(body.period.to).toBe(isoDay(localMidnight + 14 * HOUR_MS));
  });
});

describe('totals', () => {
  it('counts all-time logs by type', async () => {
    const medication = await prisma.medication.create({ data: { userId: user.id, name: 'Iron' } });
    const habit = await prisma.habit.create({ data: { name: 'Walk', trackingType: 'boolean' } });
    const other = await createUser();
    await Promise.all([
      logMood(3),
      logMood(4, daysAgo(400)),
      logSymptom(headache, daysAgo(90)),
      logSymptom(headache, new Date(), other.id),
      ...[0, 1, 2].map((day) =>
        prisma.medicationLog.create({
          data: {
            userId: user.id,
            medicationId: medication.id,
            taken: false,
            loggedAt: daysAgo(day),
          },
        }),
      ),
      prisma.habitLog.create({
        data: { userId: user.id, habitId: habit.id, valueBoolean: true, loggedAt: new Date() },
      }),
    ]);

    const { body } = await getStats();

    expect(body.totals).toEqual({ symptom: 1, mood: 2, medication: 3, habit: 1, all: 7 });
  });
});

describe('countStreak', () => {
  it.each([
    [[], 0, false],
    [['2026-12-22'], 1, true],
    [['2026-12-22', '2026-12-21', '2026-12-19'], 2, true],
    [['2026-12-21', '2026-12-20'], 2, false],
    [['2026-12-20'], 0, false],
    [['2026-12-23', '2026-12-21'], 1, false],
    [['2027-01-01', '2026-12-31'], 0, false],
  ])('%j gives %i days', (days, expected, loggedToday) => {
    expect(countStreak(days, '2026-12-22')).toEqual({ days: expected, loggedToday });
  });

  it('crosses month and year boundaries', () => {
    expect(countStreak(['2027-01-01', '2026-12-31', '2026-12-30'], '2027-01-01').days).toBe(3);
    expect(countStreak(['2028-03-01', '2028-02-29'], '2028-03-01').days).toBe(2);
  });
});
