import { createHash, randomBytes } from 'node:crypto';

export interface OpaqueToken {
  /** Sent to the user and never stored. */
  token: string;
  /** Stored in the database. */
  tokenHash: string;
  expiresAt: Date;
}

const HOUR_MS = 60 * 60 * 1000;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * HOUR_MS;
const PASSWORD_RESET_TOKEN_TTL_MS = HOUR_MS;

/**
 * Hashes a token for storage or lookup.
 * @param token - The raw token
 * @returns The SHA-256 hash. A fast hash is safe here because tokens are long and random.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateToken(ttlMs: number): OpaqueToken {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs) };
}

/**
 * Creates a long-lived refresh token.
 * @returns A random token that expires in 30 days
 */
export const generateRefreshToken = () => generateToken(REFRESH_TOKEN_TTL_MS);

/**
 * Creates a password reset token.
 * @returns A random token that expires in 1 hour
 */
export const generatePasswordResetToken = () => generateToken(PASSWORD_RESET_TOKEN_TTL_MS);
