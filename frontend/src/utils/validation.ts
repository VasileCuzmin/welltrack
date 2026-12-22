import { z } from 'zod';

// These mirror the backend's rules, so most mistakes are caught before a request is sent.

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Enter your email address')
  .pipe(z.email('Enter a valid email address'));

/** bcrypt ignores everything after 72 bytes, so the backend rejects longer passwords. */
export const newPasswordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'Use at most 72 characters');

/** Fields for choosing a new password; combine with `passwordsMatch`. */
export const newPasswordFields = {
  password: newPasswordSchema,
  confirmPassword: z.string().min(1, 'Enter the password again'),
};

/** Arguments for `.refine()` that check the confirmation matches the password. */
export const passwordsMatch: [
  check: (values: { password: string; confirmPassword: string }) => boolean,
  params: { path: string[]; message: string },
] = [
  (values: { password: string; confirmPassword: string }) =>
    values.password === values.confirmPassword,
  { path: ['confirmPassword'], message: "Passwords don't match" },
];

/**
 * The browser's IANA time zone, used as the default for new accounts.
 * @returns The time zone, or undefined if the browser doesn't report a usable one
 */
export function detectTimeZone(): string | undefined {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && /^[a-z]/i.test(zone) && zone !== 'Etc/Unknown' ? zone : undefined;
  } catch {
    return undefined;
  }
}
