import type { AuthResponse, RegisterInput, User } from '../types/user';
import { api } from './api';
import { clearSession, getRefreshToken, saveSession } from './session';

// A 401 from these endpoints means wrong credentials, not an expired access token.
const noRefresh = { skipAuthRefresh: true };

/**
 * Logs in and stores the session.
 * @param email - The email address
 * @param password - The password
 * @returns The logged-in user
 * @throws ApiError 401 if the email or password is wrong
 */
export async function login(email: string, password: string): Promise<User> {
  const { data } = await api.post<AuthResponse>('/auth/login', { email, password }, noRefresh);
  saveSession(data);
  return data.user;
}

/**
 * Creates an account, logs in, and stores the session.
 * @param input - The account details
 * @returns The new user
 * @throws ApiError 409 if the email is already registered, or 400 for invalid fields
 */
export async function register(input: RegisterInput): Promise<User> {
  const { data } = await api.post<AuthResponse>('/auth/register', input, noRefresh);
  saveSession(data);
  return data.user;
}

/**
 * Ends the session. The local session is cleared even if the backend can't be reached.
 */
export async function logout(): Promise<void> {
  const refreshToken = getRefreshToken();
  clearSession();
  if (refreshToken) {
    await api.post('/auth/logout', { refreshToken }, noRefresh).catch(() => undefined);
  }
}

/**
 * Loads the current user's profile, refreshing the access token first if needed.
 * @returns The user
 * @throws ApiError 401 if there is no valid session
 */
export async function getCurrentUser(): Promise<User> {
  const { data } = await api.get<User>('/users/me');
  return data;
}

/**
 * Asks for a password reset link. Succeeds whether or not the email is registered.
 * @param email - The email address to send the link to
 */
export async function requestPasswordReset(email: string): Promise<void> {
  await api.post('/auth/forgot-password', { email }, noRefresh);
}

/**
 * Sets a new password using the token from a reset link. Ends every session of the account.
 * @param token - The token from the link
 * @param password - The new password
 * @throws ApiError 400 if the token is invalid, used or expired, or the password is invalid
 */
export async function resetPassword(token: string, password: string): Promise<void> {
  await api.post('/auth/reset-password', { token, password }, noRefresh);
}
