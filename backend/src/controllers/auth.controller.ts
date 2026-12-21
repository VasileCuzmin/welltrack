import type { Request, Response } from 'express';
import { z } from 'zod';
import * as authService from '../services/auth.service';
import { validate } from '../utils/validate';

const isTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    // Intl also accepts fixed offsets such as "+02:00", which ignore daylight saving.
    return /^[a-z]/i.test(value);
  } catch {
    return false;
  }
};

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const newPassword = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, 'Too long: must be at most 72 bytes');
const token = z.string().min(1).max(200);

const registerSchema = z.strictObject({
  email,
  password: newPassword,
  displayName: z.string().trim().min(1).max(100).optional(),
  timezone: z.string().refine(isTimeZone, 'Must be an IANA time zone').optional(),
});
const loginSchema = z.strictObject({ email, password: z.string().min(1).max(200) });
const refreshTokenSchema = z.strictObject({ refreshToken: token });
const forgotPasswordSchema = z.strictObject({ email });
const resetPasswordSchema = z.strictObject({ token, password: newPassword });

/** Handles POST /api/auth/register. */
export async function register(req: Request, res: Response): Promise<void> {
  const body = validate(registerSchema, req.body);
  res.status(201).json(await authService.register(body));
}

/** Handles POST /api/auth/login. */
export async function login(req: Request, res: Response): Promise<void> {
  const body = validate(loginSchema, req.body);
  res.json(await authService.login(body.email, body.password));
}

/** Handles POST /api/auth/refresh. */
export async function refresh(req: Request, res: Response): Promise<void> {
  const { refreshToken } = validate(refreshTokenSchema, req.body);
  res.json(await authService.refresh(refreshToken));
}

/** Handles POST /api/auth/logout. */
export async function logout(req: Request, res: Response): Promise<void> {
  const { refreshToken } = validate(refreshTokenSchema, req.body);
  await authService.logout(refreshToken);
  res.status(204).end();
}

/** Handles POST /api/auth/forgot-password. */
export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const body = validate(forgotPasswordSchema, req.body);
  await authService.requestPasswordReset(body.email);
  res.json({ message: 'If that email is registered, a password reset has been sent' });
}

/** Handles POST /api/auth/reset-password. */
export async function resetPassword(req: Request, res: Response): Promise<void> {
  const body = validate(resetPasswordSchema, req.body);
  await authService.resetPassword(body.token, body.password);
  res.status(204).end();
}
