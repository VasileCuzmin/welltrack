// Creates a demo account with 30 days of mood and symptom logs, for trying the app and the stats
// endpoint locally. Running it again replaces the demo account and its logs.
import { PrismaClient, type Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { seedDefaults } from './defaults';

const EMAIL = 'demo@example.com';
const PASSWORD = 'welltrack-demo';
const DAYS = 30;
/** Days ago with no logs at all, so the current streak is 9 days rather than the whole month. */
const SKIPPED_DAYS = new Set([9, 10, 18]);
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** How often each system symptom is logged, as a chance per day. */
const SYMPTOM_CHANCE: Record<string, number> = {
  Fatigue: 0.8,
  Headache: 0.45,
  'Brain Fog': 0.35,
  'Joint Pain': 0.25,
  Insomnia: 0.15,
};

// A fixed seed gives the same data every run, which makes the demo predictable.
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Minutes since midnight in a time zone, so logs can be placed within each local day. */
function minutesIntoDay(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(now);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return value('hour') * 60 + value('minute');
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(value)));

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'The demo seed adds a known account and password; it does not run in production.',
    );
  }

  const prisma = new PrismaClient();
  try {
    await seedDefaults(prisma);
    const symptoms = await prisma.symptom.findMany({
      where: { userId: null, name: { in: Object.keys(SYMPTOM_CHANCE) } },
    });

    // The machine's time zone, so "today" in the demo matches the developer's today.
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    const user = await prisma.user.create({
      data: {
        email: EMAIL,
        passwordHash: await bcrypt.hash(PASSWORD, 12),
        displayName: 'Demo',
        timezone,
      },
    });

    const random = createRandom(42);
    const now = new Date();
    const elapsed = minutesIntoDay(now, timezone);
    // A time on the local day `daysAgo` before today, no later than the current time of day.
    const timeOn = (daysAgo: number) =>
      new Date(now.getTime() - daysAgo * DAY_MS - Math.floor(random() * elapsed) * MINUTE_MS);

    const moodLogs: Prisma.MoodLogCreateManyInput[] = [];
    const symptomLogs: Prisma.SymptomLogCreateManyInput[] = [];
    for (let daysAgo = DAYS - 1; daysAgo >= 0; daysAgo--) {
      if (SKIPPED_DAYS.has(daysAgo)) {
        continue;
      }
      // Mood dips mid-month and recovers, with some day-to-day noise.
      const trend = 3.4 - Math.sin(((DAYS - daysAgo) / DAYS) * Math.PI) * 1.2;
      const entries = random() < 0.3 ? 2 : 1;
      for (let i = 0; i < entries; i++) {
        moodLogs.push({
          userId: user.id,
          moodScore: clamp(trend + (random() - 0.5) * 2, 1, 5),
          energyLevel: clamp(trend - 0.5 + (random() - 0.5) * 2, 1, 5),
          stressLevel: clamp(6 - trend + (random() - 0.5) * 2, 1, 5),
          loggedAt: timeOn(daysAgo),
        });
      }
      for (const symptom of symptoms) {
        if (random() < SYMPTOM_CHANCE[symptom.name]!) {
          symptomLogs.push({
            userId: user.id,
            symptomId: symptom.id,
            severity: clamp(3 + random() * 5, 1, 10),
            loggedAt: timeOn(daysAgo),
          });
        }
      }
    }

    await prisma.moodLog.createMany({ data: moodLogs });
    await prisma.symptomLog.createMany({ data: symptomLogs });
    console.log(
      `Demo account ${EMAIL} / ${PASSWORD} (${timezone}): ${moodLogs.length} mood logs and ` +
        `${symptomLogs.length} symptom logs over ${DAYS} days`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
