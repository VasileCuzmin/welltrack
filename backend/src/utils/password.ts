import bcrypt from 'bcrypt';
import { env } from '../config/env';

// Full-strength hashing would make the tests needlessly slow.
const COST = env.NODE_ENV === 'test' ? 4 : 12;

let dummyHash: Promise<string> | undefined;

/**
 * Hashes a password for storage.
 * @param password - The plain text password, at most 72 bytes (bcrypt ignores the rest)
 * @returns The bcrypt hash
 */
export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

/**
 * Checks a password against a stored hash.
 * @param password - The plain text password to check
 * @param hash - The stored hash, or undefined if the account doesn't exist. A comparison still
 *   runs in that case, so response times don't reveal which emails are registered.
 * @returns True only if the hash exists and the password matches it
 */
export async function verifyPassword(password: string, hash: string | undefined): Promise<boolean> {
  dummyHash ??= hashPassword('no such account');
  const matches = await bcrypt.compare(password, hash ?? (await dummyHash));
  return hash !== undefined && matches;
}
