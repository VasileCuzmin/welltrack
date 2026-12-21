import { env } from '../src/config/env';
import { sendPasswordResetEmail } from '../src/services/email.service';
import { hashPassword, verifyPassword } from '../src/utils/password';
import {
  generatePasswordResetToken,
  generateRefreshToken,
  hashToken,
  type OpaqueToken,
} from '../src/utils/token';

describe('passwords', () => {
  it('stores a salted hash that only the right password matches', async () => {
    const hash = await hashPassword('correct horse');
    expect(hash).not.toContain('correct horse');
    expect(await hashPassword('correct horse')).not.toBe(hash);
    expect(await verifyPassword('correct horse', hash)).toBe(true);
    expect(await verifyPassword('wrong horse', hash)).toBe(false);
  });

  it('never matches when there is no account', async () => {
    expect(await verifyPassword('no such account', undefined)).toBe(false);
  });
});

describe('opaque tokens', () => {
  const minutesLeft = ({ expiresAt }: OpaqueToken) => (expiresAt.getTime() - Date.now()) / 60_000;

  it('are unique and exposed with their hash', () => {
    const a = generateRefreshToken();
    expect(a.token).not.toBe(generateRefreshToken().token);
    expect(a.tokenHash).toBe(hashToken(a.token));
    expect(a.tokenHash).not.toBe(a.token);
  });

  it('expire after 30 days for refresh and 1 hour for password reset', () => {
    expect(minutesLeft(generateRefreshToken())).toBeCloseTo(30 * 24 * 60, 0);
    expect(minutesLeft(generatePasswordResetToken())).toBeCloseTo(60, 0);
  });
});

describe('sendPasswordResetEmail', () => {
  afterEach(() => jest.restoreAllMocks());

  it('never logs the token in production', () => {
    const log = jest.spyOn(console, 'log').mockImplementation();
    const error = jest.spyOn(console, 'error').mockImplementation();
    jest.replaceProperty(env, 'NODE_ENV', 'production');

    sendPasswordResetEmail('a@example.com', 'secret-token');

    expect(log).not.toHaveBeenCalled();
    expect(JSON.stringify(error.mock.calls)).not.toContain('secret-token');
  });
});
