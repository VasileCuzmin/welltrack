import type { z } from 'zod';
import { AppError } from './app-error';

/**
 * Parses untrusted input against a Zod schema.
 * @param schema - The schema to apply
 * @param input - The raw input, such as a request body
 * @returns The parsed value
 * @throws AppError 400 listing the invalid fields
 */
export function validate<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(
      400,
      'Validation failed',
      result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }
  return result.data;
}
