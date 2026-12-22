import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../services/api';

/**
 * Shows a failed request's errors on a form: validation errors for known fields go next to those
 * fields, and anything else becomes a message for the whole form.
 * @param error - What the request rejected with
 * @param setError - The form's `setError`
 * @param fields - The form's field names, which match the API's
 * @returns A message to show above the form, or null if every error was shown on a field
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (!(error instanceof ApiError)) {
    return 'Something went wrong. Please try again.';
  }

  const known = new Set<string>(fields);
  const unmatched = error.details.filter((detail) => !known.has(detail.field));
  for (const detail of error.details) {
    if (known.has(detail.field)) {
      setError(detail.field as Path<T>, { type: 'server', message: detail.message });
    }
  }

  return error.details.length > 0 && unmatched.length === 0 ? null : error.message;
}
