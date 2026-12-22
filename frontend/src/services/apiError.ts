import { isAxiosError } from 'axios';
import type { ApiErrorBody, FieldError } from '../types/api';

/** Any failed API call. `status` is 0 when no response arrived, e.g. offline or timed out. */
export class ApiError extends Error {
  readonly status: number;
  readonly details: FieldError[];

  constructor(status: number, message: string, details: FieldError[] = [], options?: ErrorOptions) {
    super(message, options);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const isApiErrorBody = (data: unknown): data is ApiErrorBody =>
  typeof data === 'object' &&
  data !== null &&
  typeof (data as { error?: unknown }).error === 'string';

/**
 * Converts anything thrown by axios into an ApiError with a message that is safe to show.
 * @param error - The rejection reason from axios
 * @returns The equivalent ApiError, keeping the original as `cause`
 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (isAxiosError(error) && error.response) {
    const { status, data } = error.response;
    return isApiErrorBody(data)
      ? new ApiError(status, data.error, data.details, { cause: error })
      : new ApiError(status, 'Something went wrong. Please try again.', [], { cause: error });
  }
  return new ApiError(0, "Can't reach WellTrack. Check your connection and try again.", [], {
    cause: error,
  });
}
