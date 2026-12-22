import type { Request, Response } from 'express';
import { z } from 'zod';
import * as statsService from '../services/stats.service';
import * as userService from '../services/user.service';
import { displayNameSchema, timezoneSchema } from '../utils/schemas';
import { validate } from '../utils/validate';

const updateSchema = z
  .strictObject({ displayName: displayNameSchema, timezone: timezoneSchema })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');
const deleteSchema = z.strictObject({ password: z.string().min(1).max(200) });

/** Handles GET /api/users/me. */
export async function getMe(_req: Request, res: Response): Promise<void> {
  res.json(await userService.getProfile(res.locals.userId));
}

/** Handles GET /api/users/me/stats. */
export async function getMyStats(_req: Request, res: Response): Promise<void> {
  res.json(await statsService.getUserStats(res.locals.userId));
}

/** Handles PATCH /api/users/me. */
export async function updateMe(req: Request, res: Response): Promise<void> {
  const body = validate(updateSchema, req.body);
  res.json(await userService.updateProfile(res.locals.userId, body));
}

/** Handles DELETE /api/users/me. */
export async function deleteMe(req: Request, res: Response): Promise<void> {
  const { password } = validate(deleteSchema, req.body);
  await userService.deleteAccount(res.locals.userId, password);
  res.status(204).end();
}
