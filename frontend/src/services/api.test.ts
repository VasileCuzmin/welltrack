import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBackend, testUser } from '../test/fakeBackend';
import { ApiError, api } from './api';
import {
  clearSession,
  getAccessToken,
  hasStoredSession,
  onSessionEnded,
  saveSession,
} from './session';

const respond =
  (status: number, data: unknown): AxiosAdapter =>
  async (config) => {
    const response = { status, data, statusText: '', headers: {}, config };
    if (status >= 400) {
      throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response);
    }
    return response;
  };

const sentConfig = async (adapter = vi.fn(respond(200, {}))) => {
  await api.get('/symptoms', { adapter });
  return adapter.mock.calls[0]![0] as InternalAxiosRequestConfig;
};

const failure = async (request: Promise<unknown>) => {
  const error = await request.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
};

const getMe = () => api.get('/users/me');

beforeEach(() => {
  clearSession();
  localStorage.clear();
});

afterEach(() => {
  delete api.defaults.adapter;
});

describe('requests', () => {
  it('uses /api as the base URL by default', async () => {
    expect((await sentConfig()).baseURL).toBe('/api');
  });

  it('sends the current access token', async () => {
    saveSession({ accessToken: 'first', refreshToken: 'r' });
    expect((await sentConfig()).headers.Authorization).toBe('Bearer first');

    saveSession({ accessToken: 'second', refreshToken: 'r' });
    expect((await sentConfig()).headers.Authorization).toBe('Bearer second');
  });

  it('sends no Authorization header without a token', async () => {
    const { headers } = await sentConfig();
    expect(AxiosHeaders.from(headers).has('Authorization')).toBe(false);
  });
});

describe('errors', () => {
  it('turns backend errors into ApiErrors with the message and field details', async () => {
    const details = [{ field: 'name', message: 'Required' }];
    const adapter = respond(400, { error: 'Validation failed', details });
    const error = await failure(api.get('/symptoms', { adapter }));
    expect(error).toMatchObject({ status: 400, message: 'Validation failed', details });
  });

  it('defaults details to an empty list', async () => {
    const adapter = respond(403, { error: 'Not allowed' });
    const error = await failure(api.get('/symptoms', { adapter }));
    expect(error).toMatchObject({ status: 403, message: 'Not allowed', details: [] });
  });

  it('uses a generic message when the response is not from the backend', async () => {
    const adapter = respond(502, '<html>Bad gateway</html>');
    const error = await failure(api.get('/symptoms', { adapter }));
    expect(error).toMatchObject({
      status: 502,
      message: 'Something went wrong. Please try again.',
    });
  });

  it('reports network failures with status 0, keeping the original error', async () => {
    const original = new AxiosError('Network Error', 'ERR_NETWORK');
    const error = await failure(api.get('/symptoms', { adapter: () => Promise.reject(original) }));
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/check your connection/i);
    expect(error.cause).toBe(original);
  });
});

describe('refreshing an expired access token', () => {
  it('refreshes once and retries the request with the new token', async () => {
    const backend = fakeBackend();
    saveSession(backend.issueSession());
    backend.expireAccessTokens();

    const { data } = await getMe();

    expect(data).toEqual(testUser);
    expect(backend.calls).toEqual(['get /users/me', 'post /auth/refresh', 'get /users/me']);
    expect(backend.accessTokens.has(getAccessToken()!)).toBe(true);
  });

  it('restores a session that only has a stored refresh token', async () => {
    const backend = fakeBackend();
    localStorage.setItem('welltrack.refreshToken', backend.issueSession().refreshToken);

    expect((await getMe()).data).toEqual(testUser);
  });

  it('shares one refresh between requests that fail at the same time', async () => {
    const backend = fakeBackend();
    saveSession(backend.issueSession());
    backend.expireAccessTokens();

    await Promise.all([getMe(), getMe(), getMe()]);

    expect(backend.calls.filter((call) => call === 'post /auth/refresh')).toHaveLength(1);
  });

  it('ends the session when the refresh token is rejected', async () => {
    const backend = fakeBackend();
    saveSession({ accessToken: 'expired', refreshToken: 'revoked' });
    const ended = vi.fn();
    const unsubscribe = onSessionEnded(ended);

    const error = await failure(getMe());

    unsubscribe();
    expect(error).toMatchObject({ status: 401, message: 'Authentication required' });
    expect(ended).toHaveBeenCalledOnce();
    expect(getAccessToken()).toBeNull();
    expect(hasStoredSession()).toBe(false);
    expect(backend.calls).toEqual(['get /users/me', 'post /auth/refresh']);
  });

  it('keeps the session when the refresh fails for lack of a connection', async () => {
    const backend = fakeBackend();
    saveSession(backend.issueSession());
    backend.expireAccessTokens();
    backend.unreachable.add('post /auth/refresh');

    const error = await failure(getMe());

    expect(error.status).toBe(0);
    expect(hasStoredSession()).toBe(true);
  });

  it('retries only once if the new token is also rejected', async () => {
    const backend = fakeBackend();
    saveSession(backend.issueSession());
    backend.accessTokens.add = () => backend.accessTokens; // New tokens never become valid.
    backend.expireAccessTokens();

    await failure(getMe());

    expect(backend.calls).toEqual(['get /users/me', 'post /auth/refresh', 'get /users/me']);
  });

  it('does not refresh when told to skip it, e.g. for a failed login', async () => {
    const backend = fakeBackend();
    saveSession(backend.issueSession());

    const error = await failure(
      api.post('/auth/login', { password: 'wrong' }, { skipAuthRefresh: true }),
    );

    expect(error.status).toBe(401);
    expect(backend.calls).toEqual(['post /auth/login']);
  });
});
