import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/app-error';
import { verifyAccessToken } from '../utils/jwt';

/**
 * Requires a valid `Authorization: Bearer <access token>` header and sets `res.locals.userId`.
 * @throws AppError 401 if the token is missing or invalid, or the account no longer exists
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
  const userId = token ? verifyAccessToken(token) : null;

  // Look the user up so that tokens stop working as soon as an account is deleted.
  const user =
    userId && (await prisma.user.findUnique({ where: { id: userId }, select: { id: true } }));
  if (!user) {
    throw new AppError(401, 'Authentication required');
  }

  res.locals.userId = user.id;
  next();
}
