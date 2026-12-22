import axios, { isAxiosError } from 'axios';
import { API_URL } from '../config';
import { toApiError } from './apiError';
import { getAccessToken, refreshAccessToken } from './session';

export { ApiError, toApiError } from './apiError';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Don't refresh the access token and retry when this request gets a 401. */
    skipAuthRefresh?: boolean;
  }
}

/** Axios instance for the backend. Every call rejects with an ApiError. */
export const api = axios.create({ baseURL: API_URL, timeout: 15_000 });

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// An expired access token gets a 401: refresh it once and retry the request with the new one.
// If the session can't be refreshed, refreshAccessToken clears it and the 401 is passed on.
api.interceptors.response.use(undefined, async (error: unknown) => {
  if (isAxiosError(error) && error.response?.status === 401 && error.config) {
    const { config } = error;
    if (!config.skipAuthRefresh && (await refreshAccessToken())) {
      return api({ ...config, skipAuthRefresh: true });
    }
  }
  throw toApiError(error);
});
