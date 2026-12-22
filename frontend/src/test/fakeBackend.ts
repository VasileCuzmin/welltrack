import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';
import { api } from '../services/api';
import { authClient } from '../services/session';
import type { User } from '../types/user';

export const testUser: User = {
  id: 'b7d4c1e0-0000-4000-8000-000000000001',
  email: 'sam@example.com',
  displayName: 'Sam',
  timezone: 'UTC',
  createdAt: '2026-12-01T00:00:00.000Z',
};

export const PASSWORD = 'correct horse';
/** Registering this email fails because it is taken. */
export const TAKEN_EMAIL = 'taken@example.com';
/** The only password reset token the fake backend accepts. */
export const RESET_TOKEN = 'valid-reset-token';

/**
 * Installs an in-memory imitation of the backend's auth endpoints on both axios instances.
 * @returns The backend's state, which tests can inspect and change
 */
export function fakeBackend() {
  let counter = 0;
  const backend = {
    accessTokens: new Set<string>(),
    refreshTokens: new Set<string>(),
    /** Requests received, such as "post /auth/refresh". */
    calls: [] as string[],
    /** Routes, such as "post /auth/refresh", that fail as if the network were down. */
    unreachable: new Set<string>(),
    /** The body of the most recent request to each route. */
    lastBody: {} as Record<string, Record<string, unknown>>,
    /** Holds the next request to a route until the returned function is called. */
    hold(route: string): () => void {
      let release!: () => void;
      held.set(route, new Promise<void>((resolve) => (release = resolve)));
      return release;
    },
    /** Signs a user in on the backend's side and returns their tokens. */
    issueSession() {
      const refreshToken = `refresh-${++counter}`;
      backend.refreshTokens.add(refreshToken);
      return { accessToken: issueAccessToken(), refreshToken };
    },
    expireAccessTokens() {
      backend.accessTokens.clear();
    },
  };

  const held = new Map<string, Promise<void>>();

  const issueAccessToken = () => {
    const token = `access-${++counter}`;
    backend.accessTokens.add(token);
    return token;
  };

  const reply = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
    const response = { status, data, statusText: '', headers: {}, config };
    if (status >= 400) {
      throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, null, response);
    }
    return response;
  };

  const adapter: AxiosAdapter = async (config) => {
    const route = `${config.method} ${config.url}`;
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : {};
    backend.calls.push(route);
    backend.lastBody[route] = body;
    const gate = held.get(route);
    if (gate) {
      held.delete(route);
      await gate;
    }
    if (backend.unreachable.has(route)) {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    }

    switch (route) {
      case 'post /auth/login':
        if (body.password !== PASSWORD) {
          return reply(config, 401, { error: 'Invalid email or password' });
        }
        return reply(config, 200, { user: testUser, ...backend.issueSession() });
      case 'post /auth/register':
        if (body.email === TAKEN_EMAIL) {
          return reply(config, 409, { error: 'Email is already registered' });
        }
        return reply(config, 201, {
          user: { ...testUser, email: body.email },
          ...backend.issueSession(),
        });
      case 'post /auth/forgot-password':
        return reply(config, 200, {
          message: 'If that email is registered, a password reset has been sent',
        });
      case 'post /auth/reset-password':
        if (body.token !== RESET_TOKEN) {
          return reply(config, 400, { error: 'Invalid or expired reset token' });
        }
        backend.refreshTokens.clear();
        return reply(config, 204, '');
      case 'post /auth/refresh':
        if (!backend.refreshTokens.has(body.refreshToken)) {
          return reply(config, 401, { error: 'Invalid or expired refresh token' });
        }
        return reply(config, 200, { accessToken: issueAccessToken() });
      case 'post /auth/logout':
        backend.refreshTokens.delete(body.refreshToken);
        return reply(config, 204, '');
      case 'get /users/me': {
        const header = String(AxiosHeaders.from(config.headers).get('Authorization') ?? '');
        if (!backend.accessTokens.has(header.replace('Bearer ', ''))) {
          return reply(config, 401, { error: 'Authentication required' });
        }
        return reply(config, 200, testUser);
      }
      default:
        return reply(config, 404, { error: 'Not found' });
    }
  };

  api.defaults.adapter = adapter;
  authClient.defaults.adapter = adapter;
  return backend;
}
