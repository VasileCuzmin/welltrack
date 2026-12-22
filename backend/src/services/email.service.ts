import { env } from '../config/env';

/**
 * Delivers a password reset link. No email provider has been chosen yet, so it is logged instead.
 * @param email - The account's email address
 * @param token - The raw reset token
 */
export function sendPasswordResetEmail(email: string, token: string): void {
  // Anyone who can read the logs could use the token to take over the account.
  if (env.NODE_ENV === 'production') {
    console.error('Password reset requested, but no email provider is configured');
    return;
  }
  const link = new URL('/reset-password', env.APP_URL);
  link.searchParams.set('token', token);
  console.log(`Password reset link for ${email}: ${link.href}`);
}
