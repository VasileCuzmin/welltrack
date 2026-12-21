import { randomUUID } from 'node:crypto';
import { prisma } from '../src/config/prisma';
import { signAccessToken } from '../src/utils/jwt';

export const createUser = () =>
  prisma.user.create({
    data: { email: `${randomUUID()}@example.com`, passwordHash: 'x', displayName: 'Test' },
  });

export async function resetDatabase(): Promise<void> {
  await prisma.user.deleteMany();
  await prisma.symptom.deleteMany();
  await prisma.habit.deleteMany();
}

export async function createAuthedUser() {
  const user = await createUser();
  return { id: user.id, auth: { Authorization: `Bearer ${signAccessToken(user.id)}` } };
}
