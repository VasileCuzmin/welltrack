import type { User } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/app-error';
import { verifyPassword } from '../utils/password';

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  createdAt: Date;
}

export interface ProfileUpdate {
  displayName?: string;
  timezone?: string;
}

/**
 * Picks the fields that are safe to send to the client, leaving out the password hash.
 * @param user - The database row
 * @returns The public profile
 */
export const toUserDto = ({ id, email, displayName, timezone, createdAt }: User): UserDto => ({
  id,
  email,
  displayName,
  timezone,
  createdAt,
});

/**
 * Gets the authenticated user's profile.
 * @param userId - The ID of the authenticated user
 * @returns The profile
 * @throws AppError 401 if the account was deleted after the request was authenticated
 */
export async function getProfile(userId: string): Promise<UserDto> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError(401, 'Authentication required');
  }
  return toUserDto(user);
}

/**
 * Updates the authenticated user's display name and/or timezone.
 * @param userId - The ID of the authenticated user
 * @param data - The fields to change
 * @returns The updated profile
 * @throws AppError 401 if the account was deleted after the request was authenticated
 */
export async function updateProfile(userId: string, data: ProfileUpdate): Promise<UserDto> {
  const [user] = await prisma.user.updateManyAndReturn({ where: { id: userId }, data });
  if (!user) {
    throw new AppError(401, 'Authentication required');
  }
  return toUserDto(user);
}

/**
 * Deletes the account and, through cascading deletes, all of the user's data and sessions.
 * @param userId - The ID of the authenticated user
 * @param password - The user's current password, to confirm the deletion
 * @throws AppError 403 if the password is wrong. Not 401, so clients don't mistake it for an
 *   expired access token.
 */
export async function deleteAccount(userId: string, password: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!(await verifyPassword(password, user?.passwordHash))) {
    throw new AppError(403, 'Incorrect password');
  }
  await prisma.user.deleteMany({ where: { id: userId } });
}
