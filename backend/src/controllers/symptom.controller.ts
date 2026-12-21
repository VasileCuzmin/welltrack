import type { Request, Response } from 'express';
import { z } from 'zod';
import * as symptomService from '../services/symptom.service';
import { validate } from '../utils/validate';

const name = z.string().trim().min(1).max(100);
const category = z.string().trim().min(1).max(50);

const paramsSchema = z.object({ id: z.uuid() });
const createSchema = z.strictObject({ name, category });
const updateSchema = z
  .strictObject({ name, category, isActive: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

/** Handles GET /api/symptoms. */
export async function list(_req: Request, res: Response): Promise<void> {
  res.json(await symptomService.listSymptoms(res.locals.userId));
}

/** Handles POST /api/symptoms. */
export async function create(req: Request, res: Response): Promise<void> {
  const body = validate(createSchema, req.body);
  res.status(201).json(await symptomService.createSymptom(res.locals.userId, body));
}

/** Handles PATCH /api/symptoms/:id. */
export async function update(req: Request, res: Response): Promise<void> {
  const { id } = validate(paramsSchema, req.params);
  const body = validate(updateSchema, req.body);
  res.json(await symptomService.updateSymptom(res.locals.userId, id, body));
}

/** Handles DELETE /api/symptoms/:id. */
export async function remove(req: Request, res: Response): Promise<void> {
  const { id } = validate(paramsSchema, req.params);
  await symptomService.deleteSymptom(res.locals.userId, id);
  res.status(204).end();
}
