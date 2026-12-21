import type { Prisma, PrismaClient } from '@prisma/client';

const defaultSymptoms: Prisma.SymptomCreateManyInput[] = [
  { name: 'Headache', category: 'pain' },
  { name: 'Fatigue', category: 'general' },
  { name: 'Joint Pain', category: 'pain' },
  { name: 'Muscle Pain', category: 'pain' },
  { name: 'Nausea', category: 'digestive' },
  { name: 'Brain Fog', category: 'neurological' },
  { name: 'Dizziness', category: 'neurological' },
  { name: 'Insomnia', category: 'sleep' },
  { name: 'Anxiety', category: 'mental health' },
  { name: 'Stomach Pain', category: 'digestive' },
  { name: 'Back Pain', category: 'pain' },
];

const defaultHabits: Prisma.HabitCreateManyInput[] = [
  { name: 'Sleep Duration', trackingType: 'duration' },
  { name: 'Water Intake', trackingType: 'numeric', unit: 'glasses' },
  { name: 'Exercise', trackingType: 'boolean' },
  { name: 'Alcohol', trackingType: 'boolean' },
  { name: 'Caffeine', trackingType: 'numeric', unit: 'cups' },
];

async function seedSymptoms(prisma: PrismaClient): Promise<number> {
  const existing = await prisma.symptom.findMany({ where: { userId: null } });
  const names = new Set(existing.map((symptom) => symptom.name));
  const { count } = await prisma.symptom.createMany({
    data: defaultSymptoms.filter((symptom) => !names.has(symptom.name)),
  });
  return count;
}

async function seedHabits(prisma: PrismaClient): Promise<number> {
  const existing = await prisma.habit.findMany({ where: { userId: null } });
  const names = new Set(existing.map((habit) => habit.name));
  const { count } = await prisma.habit.createMany({
    data: defaultHabits.filter((habit) => !names.has(habit.name)),
  });
  return count;
}

// Only adds system defaults that are missing, so it is safe to run repeatedly.
export async function seedDefaults(
  prisma: PrismaClient,
): Promise<{ symptoms: number; habits: number }> {
  return { symptoms: await seedSymptoms(prisma), habits: await seedHabits(prisma) };
}
