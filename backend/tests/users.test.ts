import request from 'supertest';
import { seedDefaults } from '../prisma/defaults';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { resetDatabase } from './helpers';

const credentials = { email: 'sam@example.com', password: 'correct horse' };

let accessToken: string;
let refreshToken: string;
let userId: string;

beforeEach(async () => {
  await resetDatabase();
  const res = await request(app)
    .post('/api/auth/register')
    .send({ ...credentials, displayName: 'Sam', timezone: 'Europe/London' })
    .expect(201);
  ({ accessToken, refreshToken } = res.body);
  userId = res.body.user.id;
});

afterAll(() => prisma.$disconnect());

const me = () => ({
  get: () => request(app).get('/api/users/me').set('Authorization', `Bearer ${accessToken}`),
  patch: (body: object) =>
    request(app).patch('/api/users/me').set('Authorization', `Bearer ${accessToken}`).send(body),
  delete: (body?: object) =>
    request(app).delete('/api/users/me').set('Authorization', `Bearer ${accessToken}`).send(body),
});

describe('authentication', () => {
  it.each(['get', 'patch', 'delete'] as const)('%s /api/users/me requires a token', async (m) => {
    const res = await request(app)[m]('/api/users/me');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Authentication required' });
  });
});

describe('GET /api/users/me', () => {
  it('returns the profile without the password hash', async () => {
    const res = await me().get();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: userId,
      email: 'sam@example.com',
      displayName: 'Sam',
      timezone: 'Europe/London',
      createdAt: expect.any(String),
    });
  });
});

describe('PATCH /api/users/me', () => {
  it('updates the display name and timezone', async () => {
    const res = await me().patch({ displayName: ' Samantha ', timezone: 'America/New_York' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ displayName: 'Samantha', timezone: 'America/New_York' });
    expect((await me().get()).body).toEqual(res.body);
  });

  it('leaves omitted fields alone', async () => {
    const res = await me().patch({ timezone: 'Asia/Tokyo' });
    expect(res.body).toMatchObject({ displayName: 'Sam', timezone: 'Asia/Tokyo' });
  });

  it.each([
    ['an empty update', {}, ''],
    ['a blank display name', { displayName: '  ' }, 'displayName'],
    ['an unknown timezone', { timezone: 'Mars/Olympus' }, 'timezone'],
  ])('rejects %s', async (_name, body, field) => {
    const res = await me().patch(body);
    expect(res.status).toBe(400);
    expect(res.body.details).toEqual([{ field, message: expect.any(String) }]);
    expect((await me().get()).body).toMatchObject({
      displayName: 'Sam',
      timezone: 'Europe/London',
    });
  });

  it('rejects an email change', async () => {
    const res = await me().patch({ displayName: 'Sam', email: 'new@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.details).toEqual([{ field: '', message: expect.stringContaining('"email"') }]);
    expect((await me().get()).body).toMatchObject({ email: 'sam@example.com', displayName: 'Sam' });
  });
});

describe('DELETE /api/users/me', () => {
  it('deletes the account and all its data, and ends every session', async () => {
    await seedDefaults(prisma);
    const symptom = await prisma.symptom.create({
      data: { userId, name: 'Mine', category: 'pain' },
    });
    await prisma.symptomLog.create({
      data: { userId, symptomId: symptom.id, severity: 4, loggedAt: new Date() },
    });

    await me().delete({ password: credentials.password }).expect(204);

    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.symptom.count({ where: { userId: { not: null } } })).toBe(0);
    expect(await prisma.symptomLog.count()).toBe(0);
    expect(await prisma.refreshToken.count()).toBe(0);
    expect(await prisma.symptom.count()).toBe(11);

    await me().get().expect(401);
    await request(app).post('/api/auth/refresh').send({ refreshToken }).expect(401);
    await request(app).post('/api/auth/login').send(credentials).expect(401);
  });

  it('refuses a wrong password with 403 and keeps the account', async () => {
    const res = await me().delete({ password: 'wrong horse' });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Incorrect password' });
    await me().get().expect(200);
  });

  it('requires the password', async () => {
    await me().delete().expect(400);
    await me().delete({}).expect(400);
    await me().get().expect(200);
  });

  it('deletes only once when sent twice at once', async () => {
    const results = await Promise.all([
      me().delete({ password: credentials.password }),
      me().delete({ password: credentials.password }),
    ]);
    expect(results.every((r) => [204, 401, 403].includes(r.status))).toBe(true);
    expect(results.some((r) => r.status === 204)).toBe(true);
    expect(await prisma.user.count()).toBe(0);
  });
});
