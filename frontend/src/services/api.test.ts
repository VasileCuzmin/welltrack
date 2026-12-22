import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, setAccessTokenGetter } from './api';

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

const failure = async (adapter: AxiosAdapter) => {
  const error = await api.get('/symptoms', { adapter }).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
};

afterEach(() => setAccessTokenGetter(() => null));

describe('api', () => {
  it('uses /api as the base URL by default', async () => {
    expect((await sentConfig()).baseURL).toBe('/api');
  });

  it('sends the current access token', async () => {
    let token = 'first';
    setAccessTokenGetter(() => token);
    expect((await sentConfig()).headers.Authorization).toBe('Bearer first');

    token = 'second';
    expect((await sentConfig()).headers.Authorization).toBe('Bearer second');
  });

  it('sends no Authorization header without a token', async () => {
    const { headers } = await sentConfig();
    expect(AxiosHeaders.from(headers).has('Authorization')).toBe(false);
  });

  it('turns backend errors into ApiErrors with the message and field details', async () => {
    const details = [{ field: 'name', message: 'Required' }];
    const error = await failure(respond(400, { error: 'Validation failed', details }));
    expect(error).toMatchObject({ status: 400, message: 'Validation failed', details });
  });

  it('defaults details to an empty list', async () => {
    const error = await failure(respond(401, { error: 'Authentication required' }));
    expect(error).toMatchObject({ status: 401, message: 'Authentication required', details: [] });
  });

  it('uses a generic message when the response is not from the backend', async () => {
    const error = await failure(respond(502, '<html>Bad gateway</html>'));
    expect(error).toMatchObject({
      status: 502,
      message: 'Something went wrong. Please try again.',
    });
  });

  it('reports network failures with status 0, keeping the original error', async () => {
    const original = new AxiosError('Network Error', 'ERR_NETWORK');
    const error = await failure(() => Promise.reject(original));
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/check your connection/i);
    expect(error.cause).toBe(original);
  });
});
