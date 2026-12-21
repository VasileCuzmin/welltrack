import jwt from 'jsonwebtoken';
import { env } from '../config/env';

const ACCESS_TOKEN_TTL = '15m';

/**
 * Creates a short-lived access token.
 * @param userId - The ID of the user the token authenticates
 * @returns The signed JWT
 */
export function signAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

/**
 * Checks an access token's signature and expiry.
 * @param token - The JWT to verify
 * @returns The user ID, or null if the token is invalid or expired
 */
export function verifyAccessToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    return typeof payload === 'object' && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}
