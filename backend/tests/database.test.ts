import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { seedDefaults } from '../prisma/defaults';

const prisma = new PrismaClient();

const createUser = () =>
  prisma.user.create({
    data: { email: `${randomUUID()}@example.com`, passwordHash: 'x', displayName: 'Test' },
  });

beforeEach(async () => {
  await prisma.user.deleteMany();
  await prisma.symptom.deleteMany();
  await prisma.habit.deleteMany();
});

afterAll(() => prisma.$disconnect());

describe('seedDefaults', () => {
  it('creates every system default from the requirements', async () => {
    expect(await seedDefaults(prisma)).toEqual({ symptoms: 11, habits: 5 });

    const symptoms = await prisma.symptom.findMany();
    expect(symptoms.map((s) => s.name).sort()).toEqual(
      [
        'Headache',
        'Fatigue',
        'Joint Pain',
        'Muscle Pain',
        'Nausea',
        'Brain Fog',
        'Dizziness',
        'Insomnia',
        'Anxiety',
        'Stomach Pain',
        'Back Pain',
      ].sort(),
    );
    expect(symptoms.every((s) => s.userId === null && s.isActive)).toBe(true);

    const habits = await prisma.habit.findMany({ orderBy: { name: 'asc' } });
    expect(habits.map((h) => [h.name, h.trackingType, h.unit])).toEqual([
      ['Alcohol', 'boolean', null],
      ['Caffeine', 'numeric', 'cups'],
      ['Exercise', 'boolean', null],
      ['Sleep Duration', 'duration', null],
      ['Water Intake', 'numeric', 'glasses'],
    ]);
  });

  it('adds nothing on a second run and restores only missing defaults', async () => {
    await seedDefaults(prisma);
    expect(await seedDefaults(prisma)).toEqual({ symptoms: 0, habits: 0 });

    await prisma.symptom.deleteMany({ where: { name: 'Nausea' } });
    expect(await seedDefaults(prisma)).toEqual({ symptoms: 1, habits: 0 });
  });

  it('is not blocked by a custom symptom with the same name', async () => {
    const user = await createUser();
    await prisma.symptom.create({ data: { userId: user.id, name: 'Headache', category: 'pain' } });
    expect((await seedDefaults(prisma)).symptoms).toBe(11);
  });
});

describe('schema', () => {
  it('defaults the timezone to UTC and rejects duplicate emails', async () => {
    const user = await createUser();
    expect(user.timezone).toBe('UTC');
    await expect(
      prisma.user.create({ data: { email: user.email, passwordHash: 'x', displayName: 'Dup' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('hides a system symptom for one user only', async () => {
    await seedDefaults(prisma);
    const [a, b] = [await createUser(), await createUser()];
    const symptom = await prisma.symptom.findFirstOrThrow({ where: { name: 'Nausea' } });
    await prisma.hiddenSymptom.create({ data: { userId: a.id, symptomId: symptom.id } });

    const visibleTo = (userId: string) =>
      prisma.symptom.count({ where: { hiddenBy: { none: { userId } } } });
    expect(await visibleTo(a.id)).toBe(10);
    expect(await visibleTo(b.id)).toBe(11);
  });

  it("deletes all of a user's data with the account, leaving defaults and other users alone", async () => {
    await seedDefaults(prisma);
    const symptom = await prisma.symptom.findFirstOrThrow();
    const habit = await prisma.habit.findFirstOrThrow();
    const loggedAt = new Date();

    const populate = async (userId: string) => {
      const expiresAt = new Date(Date.now() + 60_000);
      await prisma.refreshToken.create({ data: { userId, tokenHash: randomUUID(), expiresAt } });
      await prisma.passwordResetToken.create({
        data: { userId, tokenHash: randomUUID(), expiresAt },
      });
      const custom = await prisma.symptom.create({ data: { userId, name: 'Mine', category: 'x' } });
      await prisma.symptomLog.create({
        data: { userId, symptomId: custom.id, severity: 5, loggedAt },
      });
      await prisma.symptomLog.create({
        data: { userId, symptomId: symptom.id, severity: 5, loggedAt },
      });
      await prisma.hiddenSymptom.create({ data: { userId, symptomId: symptom.id } });
      await prisma.moodLog.create({ data: { userId, moodScore: 3, loggedAt } });
      const medication = await prisma.medication.create({ data: { userId, name: 'Med' } });
      await prisma.medicationLog.create({
        data: { userId, medicationId: medication.id, taken: false, loggedAt },
      });
      await prisma.habit.create({ data: { userId, name: 'Mine', trackingType: 'boolean' } });
      await prisma.hiddenHabit.create({ data: { userId, habitId: habit.id } });
      await prisma.habitLog.create({
        data: { userId, habitId: habit.id, valueBoolean: true, loggedAt },
      });
    };

    const countsFor = async (userId: string) => {
      const where = { userId };
      return Promise.all([
        prisma.refreshToken.count({ where }),
        prisma.passwordResetToken.count({ where }),
        prisma.symptom.count({ where }),
        prisma.hiddenSymptom.count({ where }),
        prisma.symptomLog.count({ where }),
        prisma.moodLog.count({ where }),
        prisma.medication.count({ where }),
        prisma.medicationLog.count({ where }),
        prisma.habit.count({ where }),
        prisma.hiddenHabit.count({ where }),
        prisma.habitLog.count({ where }),
      ]);
    };

    const [gone, kept] = [await createUser(), await createUser()];
    await populate(gone.id);
    await populate(kept.id);

    await prisma.user.delete({ where: { id: gone.id } });

    expect(await countsFor(gone.id)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(await countsFor(kept.id)).toEqual([1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1]);
    expect(await prisma.symptom.count({ where: { userId: null } })).toBe(11);
    expect(await prisma.habit.count({ where: { userId: null } })).toBe(5);
  });
});
