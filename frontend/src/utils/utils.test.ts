import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../services/api';
import { applyApiError } from './formErrors';
import { detectTimeZone } from './validation';

describe('applyApiError', () => {
  const fields = ['email', 'password'] as const;

  it('puts field errors on their fields and returns no form message', () => {
    const setError = vi.fn();
    const error = new ApiError(400, 'Validation failed', [
      { field: 'email', message: 'Invalid email' },
    ]);

    expect(applyApiError(error, setError, fields)).toBeNull();
    expect(setError).toHaveBeenCalledWith('email', { type: 'server', message: 'Invalid email' });
  });

  it('returns the message when some errors are for unknown fields', () => {
    const setError = vi.fn();
    const error = new ApiError(400, 'Validation failed', [
      { field: 'password', message: 'Too short' },
      { field: '', message: 'Unrecognized key: "extra"' },
    ]);

    expect(applyApiError(error, setError, fields)).toBe('Validation failed');
    expect(setError).toHaveBeenCalledTimes(1);
  });

  it('returns the message for errors without field details', () => {
    expect(applyApiError(new ApiError(401, 'Invalid email or password'), vi.fn(), fields)).toBe(
      'Invalid email or password',
    );
  });

  it('returns a generic message for unexpected errors', () => {
    expect(applyApiError(new TypeError('boom'), vi.fn(), fields)).toBe(
      'Something went wrong. Please try again.',
    );
  });
});

describe('detectTimeZone', () => {
  const withZone = (timeZone: string | undefined) =>
    vi
      .spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
      .mockReturnValue({ timeZone } as Intl.ResolvedDateTimeFormatOptions);

  it("returns the browser's IANA time zone", () => {
    withZone('Europe/London');
    expect(detectTimeZone()).toBe('Europe/London');
    vi.restoreAllMocks();
  });

  it.each([undefined, '', 'Etc/Unknown', '+02:00'])('ignores %j', (zone) => {
    withZone(zone);
    expect(detectTimeZone()).toBeUndefined();
    vi.restoreAllMocks();
  });
});
