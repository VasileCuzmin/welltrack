import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';
import { signAccessToken, verifyAccessToken } from '../src/utils/jwt';

describe('access tokens', () => {
  const userId = randomUUID();

  afterEach(() => jest.useRealTimers());

  it('round-trips the user id', () => {
    expect(verifyAccessToken(signAccessToken(userId))).toBe(userId);
  });

  it('expires after 15 minutes', () => {
    jest.useFakeTimers();
    const token = signAccessToken(userId);
    jest.advanceTimersByTime(14 * 60_000);
    expect(verifyAccessToken(token)).toBe(userId);
    jest.advanceTimersByTime(2 * 60_000);
    expect(verifyAccessToken(token)).toBeNull();
  });

  it.each([
    ['garbage', 'not-a-token'],
    ['another secret', jwt.sign({}, env.JWT_REFRESH_SECRET, { subject: userId })],
    ['no signature', jwt.sign({}, '', { subject: userId, algorithm: 'none' })],
    ['no subject', jwt.sign({}, env.JWT_ACCESS_SECRET)],
  ])('rejects a token with %s', (_name, token) => {
    expect(verifyAccessToken(token)).toBeNull();
  });
});
