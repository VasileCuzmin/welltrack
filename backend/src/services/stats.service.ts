import { prisma } from '../config/prisma';
import type { SymptomFrequency, UserStats } from '../types/stats';
import { AppError } from '../utils/app-error';

export const STATS_PERIOD_DAYS = 30;
const TOP_SYMPTOMS_LIMIT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

interface Period {
  /** Today in the user's time zone, YYYY-MM-DD. */
  today: string;
  from: string;
  /** The instant the user's local day `from` began. */
  since: Date;
}

// PostgreSQL does the time zone math, so days follow the user's zone, daylight saving included.
async function getPeriod(timezone: string): Promise<Period> {
  const [period] = await prisma.$queryRaw<Period[]>`
    SELECT to_char(today, 'YYYY-MM-DD') AS today,
           to_char(first_day, 'YYYY-MM-DD') AS "from",
           first_day::timestamp AT TIME ZONE ${timezone} AS since
    FROM (
      SELECT local_today AS today, local_today - ${STATS_PERIOD_DAYS - 1}::int AS first_day
      FROM (SELECT (now() AT TIME ZONE ${timezone})::date AS local_today) AS t
    ) AS p`;
  return period!;
}

/** The distinct local days, newest first, on which the user logged anything. */
async function getLoggedDays(userId: string, timezone: string): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ day: string }[]>`
    SELECT DISTINCT to_char(logged_at AT TIME ZONE ${timezone}, 'YYYY-MM-DD') AS day
    FROM (
      SELECT logged_at FROM symptom_logs WHERE user_id = ${userId}::uuid
      UNION ALL SELECT logged_at FROM mood_logs WHERE user_id = ${userId}::uuid
      UNION ALL SELECT logged_at FROM medication_logs WHERE user_id = ${userId}::uuid
      UNION ALL SELECT logged_at FROM habit_logs WHERE user_id = ${userId}::uuid
    ) AS logs
    ORDER BY day DESC`;
  return rows.map((row) => row.day);
}

async function getTopSymptoms(userId: string, since: Date): Promise<SymptomFrequency[]> {
  return prisma.$queryRaw<SymptomFrequency[]>`
    SELECT s.id AS "symptomId", s.name, count(*)::int AS count
    FROM symptom_logs l
    JOIN symptoms s ON s.id = l.symptom_id
    WHERE l.user_id = ${userId}::uuid AND l.logged_at >= ${since} AND l.logged_at <= now()
    GROUP BY s.id, s.name
    ORDER BY count DESC, s.name ASC
    LIMIT ${TOP_SYMPTOMS_LIMIT}`;
}

const previousDay = (day: string): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);

/**
 * Counts consecutive logged days ending today, or ending yesterday if nothing is logged yet today.
 * @param loggedDays - Distinct YYYY-MM-DD days, newest first. Days after `today` are ignored.
 * @param today - Today in the user's time zone, YYYY-MM-DD
 * @returns The streak length and whether today is part of it
 */
export function countStreak(
  loggedDays: string[],
  today: string,
): { days: number; loggedToday: boolean } {
  const logged = new Set(loggedDays.filter((day) => day <= today));
  const loggedToday = logged.has(today);
  let day = loggedToday ? today : previousDay(today);
  let days = 0;
  while (logged.has(day)) {
    days += 1;
    day = previousDay(day);
  }
  return { days, loggedToday };
}

/**
 * Summarizes the authenticated user's logs: average mood and most logged symptoms over the last
 * 30 days, the current logging streak, and all-time totals by log type.
 * @param userId - The ID of the authenticated user
 * @returns The statistics, with days counted in the user's time zone
 * @throws AppError 401 if the account was deleted after the request was authenticated
 */
export async function getUserStats(userId: string): Promise<UserStats> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  if (!user) {
    throw new AppError(401, 'Authentication required');
  }

  const period = await getPeriod(user.timezone);
  const recent = { userId, loggedAt: { gte: period.since, lte: new Date() } };
  const byUser = { where: { userId } };

  const [mood, topSymptoms, loggedDays, symptom, moodTotal, medication, habit] = await Promise.all([
    prisma.moodLog.aggregate({ where: recent, _avg: { moodScore: true }, _count: true }),
    getTopSymptoms(userId, period.since),
    getLoggedDays(userId, user.timezone),
    prisma.symptomLog.count(byUser),
    prisma.moodLog.count(byUser),
    prisma.medicationLog.count(byUser),
    prisma.habitLog.count(byUser),
  ]);

  const average = mood._avg.moodScore;
  return {
    period: { days: STATS_PERIOD_DAYS, from: period.from, to: period.today },
    mood: {
      average: average === null ? null : Math.round(average * 100) / 100,
      logCount: mood._count,
    },
    topSymptoms,
    streak: countStreak(loggedDays, period.today),
    totals: {
      symptom,
      mood: moodTotal,
      medication,
      habit,
      all: symptom + moodTotal + medication + habit,
    },
  };
}
