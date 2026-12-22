import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { resetDatabase } from './helpers';

const credentials = { email: 'sam@example.com', password: 'correct horse' };
const past = new Date(Date.now() - 1000);

let log: jest.SpyInstance;

beforeEach(async () => {
  await resetDatabase();
  log = jest.spyOn(console, 'log').mockImplementation();
});

afterEach(() => jest.restoreAllMocks());

afterAll(() => prisma.$disconnect());

const post = (path: string, body?: object) => request(app).post(`/api/auth/${path}`).send(body);

const register = async () =>
  (await post('register', credentials).expect(201)).body as {
    user: { id: string };
    accessToken: string;
    refreshToken: string;
  };

const callApi = (accessToken: string) =>
  request(app).get('/api/symptoms').set('Authorization', `Bearer ${accessToken}`);

/** Requests a reset and returns the token from the link that was logged in place of an email. */
const requestReset = async (): Promise<string> => {
  log.mockClear();
  await post('forgot-password', { email: credentials.email }).expect(200);
  const link = String(log.mock.calls[0]?.[0]).split(': ')[1] ?? '';
  expect(link).toMatch(/^http:\/\/localhost:5173\/reset-password\?token=/);
  return new URL(link).searchParams.get('token') ?? '';
};

describe('POST /api/auth/register', () => {
  it('creates an account and returns working tokens', async () => {
    const res = await post('register', {
      ...credentials,
      displayName: ' Sam ',
      timezone: 'Europe/London',
    });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      user: {
        id: expect.any(String),
        email: 'sam@example.com',
        displayName: 'Sam',
        timezone: 'Europe/London',
        createdAt: expect.any(String),
      },
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
    });
    await callApi(res.body.accessToken).expect(200);
    await post('refresh', { refreshToken: res.body.refreshToken }).expect(200);
  });

  it('stores only hashes of the password and refresh token', async () => {
    const { user, refreshToken } = await register();
    const row = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { refreshTokens: true },
    });
    expect(row.passwordHash).toMatch(/^\$2b\$/);
    expect(row.refreshTokens).toHaveLength(1);
    expect(JSON.stringify(row)).not.toContain(refreshToken);
  });

  it('defaults the display name and timezone', async () => {
    const { user } = await register();
    expect(user).toMatchObject({ displayName: 'sam', timezone: 'UTC' });
  });

  it('rejects an email that is already registered, ignoring case and spaces', async () => {
    await register();
    const res = await post('register', { ...credentials, email: ' SAM@Example.com ' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Email is already registered' });
  });

  it('creates one account when the same email registers twice at once', async () => {
    const results = await Promise.all([
      post('register', credentials),
      post('register', credentials),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it.each([
    ['an invalid email', { email: 'nope' }, 'email'],
    ['a short password', { password: '1234567' }, 'password'],
    ['a password over 72 bytes', { password: 'é'.repeat(37) }, 'password'],
    ['a blank display name', { displayName: ' ' }, 'displayName'],
    ['an unknown timezone', { timezone: 'Mars/Olympus' }, 'timezone'],
    ['an offset as timezone', { timezone: '+02:00' }, 'timezone'],
  ])('rejects %s', async (_name, change, field) => {
    const res = await post('register', { ...credentials, ...change });
    expect(res.status).toBe(400);
    expect(res.body.details).toEqual([{ field, message: expect.any(String) }]);
  });
});

describe('POST /api/auth/login', () => {
  it('returns working tokens and keeps other sessions', async () => {
    const first = await register();
    const res = await post('login', { ...credentials, email: 'Sam@Example.com' });
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual(first.user);
    await callApi(res.body.accessToken).expect(200);
    await post('refresh', { refreshToken: res.body.refreshToken }).expect(200);
    await post('refresh', { refreshToken: first.refreshToken }).expect(200);
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    await register();
    const wrong = await post('login', { ...credentials, password: 'wrong horse' });
    const unknown = await post('login', { ...credentials, email: 'nobody@example.com' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual({ error: 'Invalid email or password' });
    expect(unknown.body).toEqual(wrong.body);
  });

  it("clears the user's expired refresh tokens", async () => {
    await register();
    await prisma.refreshToken.updateMany({ data: { expiresAt: past } });
    await post('login', credentials).expect(200);
    expect(await prisma.refreshToken.count()).toBe(1);
  });
});

describe('POST /api/auth/refresh', () => {
  it('issues a working access token', async () => {
    const { refreshToken } = await register();
    const res = await post('refresh', { refreshToken });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ accessToken: expect.any(String) });
    await callApi(res.body.accessToken).expect(200);
  });

  it('rejects unknown and expired tokens', async () => {
    const { refreshToken } = await register();
    await post('refresh', { refreshToken: 'unknown' }).expect(401);
    await prisma.refreshToken.updateMany({ data: { expiresAt: past } });
    await post('refresh', { refreshToken }).expect(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('revokes only the given session and can be repeated', async () => {
    const first = await register();
    const second = (await post('login', credentials).expect(200)).body;
    await post('logout', { refreshToken: first.refreshToken }).expect(204);
    await post('logout', { refreshToken: first.refreshToken }).expect(204);
    await post('refresh', { refreshToken: first.refreshToken }).expect(401);
    await post('refresh', { refreshToken: second.refreshToken }).expect(200);
  });
});

describe('password reset', () => {
  const password = 'new battery staple';

  it('changes the password and ends every session', async () => {
    const { refreshToken } = await register();
    const token = await requestReset();
    await post('reset-password', { token, password }).expect(204);

    await post('login', credentials).expect(401);
    await post('login', { ...credentials, password }).expect(200);
    await post('refresh', { refreshToken }).expect(401);
  });

  it('gives the same response for an unknown email, without sending anything', async () => {
    await register();
    const known = await post('forgot-password', { email: credentials.email });
    log.mockClear();
    const unknown = await post('forgot-password', { email: 'nobody@example.com' });
    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);
    expect(log).not.toHaveBeenCalled();
  });

  it('accepts a token only once, even when submitted twice at once', async () => {
    await register();
    const token = await requestReset();
    const results = await Promise.all([
      post('reset-password', { token, password }),
      post('reset-password', { token, password }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 400]);
  });

  it('rejects unknown, replaced and expired tokens', async () => {
    await register();
    const replaced = await requestReset();
    const expired = await requestReset();
    await prisma.passwordResetToken.updateMany({ data: { expiresAt: past } });

    for (const token of ['unknown', replaced, expired]) {
      const res = await post('reset-password', { token, password });
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Invalid or expired reset token' });
    }
    await post('login', credentials).expect(200);
  });

  it('keeps the token usable after a rejected password', async () => {
    await register();
    const token = await requestReset();
    await post('reset-password', { token, password: 'short' }).expect(400);
    await post('reset-password', { token, password }).expect(204);
  });
});

it.each(['register', 'login', 'refresh', 'logout', 'forgot-password', 'reset-password'])(
  'POST /api/auth/%s rejects a missing body',
  async (path) => {
    const res = await request(app).post(`/api/auth/${path}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  },
);
