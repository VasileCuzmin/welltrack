import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/app-error';

export interface SymptomDto {
  id: string;
  name: string;
  category: string;
  /** False when hidden: by this user for a system symptom, or on the row for a custom one. */
  isActive: boolean;
  isSystem: boolean;
}

export interface SymptomUpdate {
  name?: string;
  category?: string;
  isActive?: boolean;
}

// Other users' symptoms are never matched, so they look the same as ones that don't exist.
const availableTo = (userId: string): Prisma.SymptomWhereInput => ({
  OR: [{ userId }, { userId: null, isActive: true }],
});

const withHiddenBy = (userId: string) =>
  ({ hiddenBy: { where: { userId } } }) satisfies Prisma.SymptomInclude;

type SymptomRow = Prisma.SymptomGetPayload<{ include: { hiddenBy: true } }>;

const toDto = (row: SymptomRow): SymptomDto => ({
  id: row.id,
  name: row.name,
  category: row.category,
  isActive: row.isActive && row.hiddenBy.length === 0,
  isSystem: row.userId === null,
});

async function findSymptom(userId: string, id: string): Promise<SymptomRow> {
  const symptom = await prisma.symptom.findFirst({
    where: { id, ...availableTo(userId) },
    include: withHiddenBy(userId),
  });
  if (!symptom) {
    throw new AppError(404, 'Symptom not found');
  }
  return symptom;
}

/**
 * Lists the system defaults plus the user's custom symptoms, including hidden ones.
 * @param userId - The ID of the authenticated user
 * @returns The symptoms ordered by name, with `isActive` false for hidden ones
 */
export async function listSymptoms(userId: string): Promise<SymptomDto[]> {
  const symptoms = await prisma.symptom.findMany({
    where: availableTo(userId),
    include: withHiddenBy(userId),
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
  return symptoms.map(toDto);
}

/**
 * Creates a custom symptom that only this user can see.
 * @param userId - The ID of the user creating the symptom
 * @param data - The symptom's name and category
 * @returns The created symptom
 */
export async function createSymptom(
  userId: string,
  data: { name: string; category: string },
): Promise<SymptomDto> {
  const symptom = await prisma.symptom.create({
    data: { ...data, userId },
    include: withHiddenBy(userId),
  });
  return toDto(symptom);
}

/**
 * Updates a custom symptom, or hides/shows a system one for this user.
 * @param userId - The ID of the authenticated user
 * @param id - The symptom ID
 * @param data - The fields to change; only `isActive` is allowed for system symptoms
 * @returns The updated symptom
 * @throws AppError 404 if the symptom doesn't exist or belongs to another user
 * @throws AppError 403 if changing the name or category of a system symptom
 */
export async function updateSymptom(
  userId: string,
  id: string,
  data: SymptomUpdate,
): Promise<SymptomDto> {
  const symptom = await findSymptom(userId, id);

  if (symptom.userId !== null) {
    const updated = await prisma.symptom.update({
      where: { id, userId },
      data,
      include: withHiddenBy(userId),
    });
    return toDto(updated);
  }

  if (data.name !== undefined || data.category !== undefined) {
    throw new AppError(403, 'System symptoms can only be hidden or shown');
  }

  // The row is shared by everyone, so visibility is stored per user.
  if (data.isActive === false) {
    await prisma.hiddenSymptom.createMany({
      data: [{ userId, symptomId: id }],
      skipDuplicates: true,
    });
  } else if (data.isActive === true) {
    await prisma.hiddenSymptom.deleteMany({ where: { userId, symptomId: id } });
  }
  return toDto(await findSymptom(userId, id));
}

/**
 * Deletes a custom symptom along with all of its logs.
 * @param userId - The ID of the authenticated user
 * @param id - The symptom ID
 * @throws AppError 404 if the symptom doesn't exist or belongs to another user
 * @throws AppError 403 if it is a system symptom
 */
export async function deleteSymptom(userId: string, id: string): Promise<void> {
  const symptom = await findSymptom(userId, id);
  if (symptom.userId === null) {
    throw new AppError(403, 'System symptoms cannot be deleted');
  }
  await prisma.symptom.deleteMany({ where: { id, userId } });
}
