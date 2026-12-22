import axios, { isAxiosError } from 'axios';
import { API_URL } from '../config';
import { toApiError } from './apiError';

/*
 * The access token lives only in memory, so a script that reads storage can't take it. The
 * refresh token is in localStorage so that users stay logged in across visits; httpOnly cookies
 * would be safer but need backend changes.
 */
const REFRESH_TOKEN_KEY = 'welltrack.refreshToken';

let accessToken: string | null = null;
let refreshing: Promise<string | null> | null = null;
const endListeners = new Set<() => void>();

/** Client for /auth/refresh. Separate from `api` so that refreshing can't trigger a refresh. */
export const authClient = axios.create({ baseURL: API_URL, timeout: 15_000 });

// Storage can be unavailable, e.g. when the browser blocks it for privacy.
function readRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeRefreshToken(token: string | null): void {
  try {
    if (token === null) {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } else {
      localStorage.setItem(REFRESH_TOKEN_KEY, token);
    }
  } catch {
    // The session then lasts until the page is closed.
  }
}

/** The access token to send with API requests, if any. */
export const getAccessToken = (): string | null => accessToken;

/** The stored refresh token, needed to log out. */
export const getRefreshToken = (): string | null => readRefreshToken();

/** Whether a previous visit left a session that may still be valid. */
export const hasStoredSession = (): boolean => readRefreshToken() !== null;

/**
 * Stores the tokens from a login or registration.
 * @param tokens - The access and refresh tokens returned by the backend
 */
export function saveSession(tokens: { accessToken: string; refreshToken: string }): void {
  accessToken = tokens.accessToken;
  writeRefreshToken(tokens.refreshToken);
}

/** Forgets both tokens and tells every listener that the user is logged out. */
export function clearSession(): void {
  accessToken = null;
  writeRefreshToken(null);
  endListeners.forEach((listener) => listener());
}

/**
 * Subscribes to the session ending, whether by logout or because it could no longer be refreshed.
 * @param listener - Called each time the session is cleared
 * @returns A function that unsubscribes
 */
export function onSessionEnded(listener: () => void): () => void {
  endListeners.add(listener);
  return () => endListeners.delete(listener);
}

async function requestNewAccessToken(): Promise<string | null> {
  const refreshToken = readRefreshToken();
  if (!refreshToken) {
    return null;
  }
  try {
    const { data } = await authClient.post<{ accessToken: string }>('/auth/refresh', {
      refreshToken,
    });
    accessToken = data.accessToken;
    return accessToken;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 401) {
      clearSession();
      return null;
    }
    // Keep the tokens: a network problem doesn't mean the session is over.
    throw toApiError(error);
  }
}

/**
 * Gets a new access token using the stored refresh token. Calls made while a refresh is in
 * progress share it, so several requests failing at once cause only one refresh.
 * @returns The new access token, or null if there is no session or it has expired, in which case
 *   the session is cleared
 * @throws ApiError if the backend can't be reached; the session is kept
 */
export function refreshAccessToken(): Promise<string | null> {
  refreshing ??= requestNewAccessToken().finally(() => {
    refreshing = null;
  });
  return refreshing;
}
