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
    if (backend.unreachable.has(route)) {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    }

    switch (route) {
      case 'post /auth/login':
        if (body.password !== PASSWORD) {
          return reply(config, 401, { error: 'Invalid email or password' });
        }
        return reply(config, 200, { user: testUser, ...backend.issueSession() });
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
