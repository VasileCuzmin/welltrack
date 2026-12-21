import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { seedDefaults } from '../prisma/defaults';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { signAccessToken } from '../src/utils/jwt';
import { createAuthedUser, resetDatabase } from './helpers';

type Authed = Awaited<ReturnType<typeof createAuthedUser>>;

let user: Authed;
let other: Authed;
let systemId: string;

beforeEach(async () => {
  await resetDatabase();
  await seedDefaults(prisma);
  user = await createAuthedUser();
  other = await createAuthedUser();
  systemId = (await prisma.symptom.findFirstOrThrow({ where: { name: 'Nausea' } })).id;
});

afterAll(() => prisma.$disconnect());

const list = async (as: Authed) =>
  (await request(app).get('/api/symptoms').set(as.auth).expect(200)).body as {
    id: string;
    name: string;
    isActive: boolean;
  }[];

const create = async (as: Authed, name = 'Tinnitus') =>
  (
    await request(app)
      .post('/api/symptoms')
      .set(as.auth)
      .send({ name, category: 'neurological' })
      .expect(201)
  ).body as { id: string };

const patch = (as: Authed, id: string, body: object) =>
  request(app).patch(`/api/symptoms/${id}`).set(as.auth).send(body);

const remove = (as: Authed, id: string) => request(app).delete(`/api/symptoms/${id}`).set(as.auth);

describe('authentication', () => {
  it.each([
    ['get', '/api/symptoms'],
    ['post', '/api/symptoms'],
    ['patch', `/api/symptoms/${randomUUID()}`],
    ['delete', `/api/symptoms/${randomUUID()}`],
  ] as const)('%s %s requires a token', async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Authentication required' });
  });

  it('rejects invalid tokens and tokens for deleted accounts', async () => {
    const get = (header: string) =>
      request(app).get('/api/symptoms').set('Authorization', header).expect(401);
    await get('Bearer nonsense');
    await get(signAccessToken(user.id));
    await prisma.user.delete({ where: { id: user.id } });
    await get(user.auth.Authorization);
  });
});

describe('GET /api/symptoms', () => {
  it("returns system defaults and the user's own symptoms, but not other users'", async () => {
    await create(user, 'Mine');
    await create(other, 'Theirs');

    const symptoms = await list(user);
    expect(symptoms).toHaveLength(12);
    expect(symptoms).toContainEqual({
      id: expect.any(String),
      name: 'Mine',
      category: 'neurological',
      isActive: true,
      isSystem: false,
    });
    expect(symptoms).toContainEqual({
      id: systemId,
      name: 'Nausea',
      category: 'digestive',
      isActive: true,
      isSystem: true,
    });
    expect(symptoms.map((s) => s.name)).not.toContain('Theirs');
  });
});

describe('POST /api/symptoms', () => {
  it('creates a custom symptom with trimmed values', async () => {
    const res = await request(app)
      .post('/api/symptoms')
      .set(user.auth)
      .send({ name: '  Tinnitus ', category: ' neurological ' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(String),
      name: 'Tinnitus',
      category: 'neurological',
      isActive: true,
      isSystem: false,
    });
    const row = await prisma.symptom.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.userId).toBe(user.id);
  });

  it.each([
    ['a missing category', { name: 'X' }, 'category'],
    ['a blank name', { name: '   ', category: 'pain' }, 'name'],
    ['a long name', { name: 'x'.repeat(101), category: 'pain' }, 'name'],
    ['an unknown field', { name: 'X', category: 'pain', userId: null }, ''],
  ])('rejects %s', async (_name, body, field) => {
    const res = await request(app).post('/api/symptoms').set(user.auth).send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'Validation failed',
      details: [{ field, message: expect.any(String) }],
    });
  });

  it('rejects a request with no body', async () => {
    await request(app).post('/api/symptoms').set(user.auth).expect(400);
  });
});

describe('PATCH /api/symptoms/:id', () => {
  it('updates a custom symptom, leaving omitted fields alone', async () => {
    const { id } = await create(user);
    const res = await patch(user, id, { name: 'Ringing', isActive: false });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id,
      name: 'Ringing',
      category: 'neurological',
      isActive: false,
      isSystem: false,
    });
  });

  it('hides and shows a system symptom for the current user only', async () => {
    const activeFor = async (as: Authed) =>
      (await list(as)).find((s) => s.id === systemId)?.isActive;

    // Repeating a request is harmless.
    for (const isActive of [false, false, true, true]) {
      const res = await patch(user, systemId, { isActive });
      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(isActive);
      expect(await activeFor(user)).toBe(isActive);
      expect(await activeFor(other)).toBe(true);
    }
  });

  it('refuses to rename a system symptom, and hides nothing when it does', async () => {
    const res = await patch(user, systemId, { name: 'Hacked', isActive: false });
    expect(res.status).toBe(403);
    expect((await list(user)).find((s) => s.id === systemId)).toMatchObject({
      name: 'Nausea',
      isActive: true,
    });
  });

  it("returns 404 for another user's symptom or an unknown one", async () => {
    const { id } = await create(other);
    await patch(user, id, { name: 'Hacked' }).expect(404);
    await patch(user, randomUUID(), { name: 'X' }).expect(404);
    expect((await list(other)).find((s) => s.id === id)?.name).toBe('Tinnitus');
  });

  it('rejects an empty update and a malformed id', async () => {
    const { id } = await create(user);
    await patch(user, id, {}).expect(400);
    await patch(user, 'not-a-uuid', { name: 'X' }).expect(400);
  });
});

describe('DELETE /api/symptoms/:id', () => {
  it('deletes a custom symptom and its logs', async () => {
    const { id } = await create(user);
    await prisma.symptomLog.create({
      data: { userId: user.id, symptomId: id, severity: 5, loggedAt: new Date() },
    });

    await remove(user, id).expect(204);
    expect(await prisma.symptomLog.count()).toBe(0);
    await remove(user, id).expect(404);
  });

  it('refuses to delete a system symptom', async () => {
    await remove(user, systemId).expect(403);
    expect(await list(user)).toHaveLength(11);
  });

  it("returns 404 for another user's symptom and keeps it", async () => {
    const { id } = await create(other);
    await remove(user, id).expect(404);
    expect(await list(other)).toHaveLength(12);
  });

  it('rejects a malformed id', async () => {
    await remove(user, 'not-a-uuid').expect(400);
  });
});
