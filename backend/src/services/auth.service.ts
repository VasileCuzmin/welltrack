import { Prisma, type User } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/app-error';
import { signAccessToken } from '../utils/jwt';
import { hashPassword, verifyPassword } from '../utils/password';
import { generatePasswordResetToken, generateRefreshToken, hashToken } from '../utils/token';
import { sendPasswordResetEmail } from './email.service';

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  createdAt: Date;
}

export interface Session {
  user: UserDto;
  accessToken: string;
  refreshToken: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  displayName?: string;
  timezone?: string;
}

const toDto = ({ id, email, displayName, timezone, createdAt }: User): UserDto => ({
  id,
  email,
  displayName,
  timezone,
  createdAt,
});

async function startSession(user: User): Promise<Session> {
  const { token, tokenHash, expiresAt } = generateRefreshToken();
  await prisma.refreshToken.create({ data: { userId: user.id, tokenHash, expiresAt } });
  return { user: toDto(user), accessToken: signAccessToken(user.id), refreshToken: token };
}

/**
 * Creates an account and logs it in.
 * @param input - The account details. `displayName` defaults to the part of the email before the @.
 * @returns The new user and their tokens
 * @throws AppError 409 if the email is already registered
 */
export async function register(input: RegisterInput): Promise<Session> {
  const { email, password, timezone } = input;
  const displayName = input.displayName ?? email.slice(0, email.lastIndexOf('@'));
  const passwordHash = await hashPassword(password);

  try {
    const user = await prisma.user.create({ data: { email, passwordHash, displayName, timezone } });
    return await startSession(user);
  } catch (error) {
    // Relying on the unique constraint also covers two simultaneous registrations.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'Email is already registered');
    }
    throw error;
  }
}

/**
 * Logs a user in, keeping their sessions on other devices.
 * @param email - The normalized email address
 * @param password - The plain text password
 * @returns The user and their tokens
 * @throws AppError 401 if the email or password is wrong, without saying which
 */
export async function login(email: string, password: string): Promise<Session> {
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!user || !valid) {
    throw new AppError(401, 'Invalid email or password');
  }

  await prisma.refreshToken.deleteMany({
    where: { userId: user.id, expiresAt: { lte: new Date() } },
  });
  return startSession(user);
}

/**
 * Issues a new access token. The refresh token stays valid until it expires or is revoked.
 * @param refreshToken - The raw refresh token
 * @returns The new access token
 * @throws AppError 401 if the refresh token is unknown, revoked, or expired
 */
export async function refresh(refreshToken: string): Promise<{ accessToken: string }> {
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken), expiresAt: { gt: new Date() } },
  });
  if (!stored) {
    throw new AppError(401, 'Invalid or expired refresh token');
  }
  return { accessToken: signAccessToken(stored.userId) };
}

/**
 * Revokes a refresh token. Does nothing if it is unknown, so logging out always succeeds.
 * @param refreshToken - The raw refresh token
 */
export async function logout(refreshToken: string): Promise<void> {
  await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(refreshToken) } });
}

/**
 * Sends a password reset token, replacing any earlier one. Does nothing if the email is unknown.
 * @param email - The normalized email address
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return;
  }

  const { token, tokenHash, expiresAt } = generatePasswordResetToken();
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } }),
  ]);
  sendPasswordResetEmail(user.email, token);
}

/**
 * Sets a new password and logs the user out everywhere.
 * @param token - The raw password reset token, which can be used only once
 * @param password - The new plain text password
 * @throws AppError 400 if the token is unknown, already used, or expired
 */
export async function resetPassword(token: string, password: string): Promise<void> {
  const tokenHash = hashToken(token);
  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    const stored = await tx.passwordResetToken.findUnique({
      where: { tokenHash, expiresAt: { gt: new Date() } },
    });
    // The delete count decides the winner if the same token is submitted twice at once.
    const { count } = await tx.passwordResetToken.deleteMany({ where: { tokenHash } });
    if (!stored || count === 0) {
      throw new AppError(400, 'Invalid or expired reset token');
    }
    await tx.user.update({ where: { id: stored.userId }, data: { passwordHash } });
    await tx.refreshToken.deleteMany({ where: { userId: stored.userId } });
  });
}
