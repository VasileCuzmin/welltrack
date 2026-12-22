import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/api';
import { clearSession, getAccessToken, hasStoredSession } from '../services/session';
import { PASSWORD, fakeBackend, testUser } from '../test/fakeBackend';
import { AuthProvider } from './AuthProvider';

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;
const renderAuth = () => renderHook(useAuth, { wrapper });

let backend: ReturnType<typeof fakeBackend>;

beforeEach(() => {
  clearSession();
  localStorage.clear();
  backend = fakeBackend();
});

describe('AuthProvider', () => {
  it('starts logged out without a saved session, without calling the backend', () => {
    const { result } = renderAuth();
    expect(result.current).toMatchObject({ status: 'unauthenticated', user: null });
    expect(backend.calls).toEqual([]);
  });

  it('restores a saved session on startup', async () => {
    localStorage.setItem('welltrack.refreshToken', backend.issueSession().refreshToken);

    const { result } = renderAuth();

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.user).toEqual(testUser);
  });

  it('discards a saved session that has expired', async () => {
    localStorage.setItem('welltrack.refreshToken', 'expired');

    const { result } = renderAuth();

    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));
    expect(hasStoredSession()).toBe(false);
  });

  it('logs in and stores the session', async () => {
    const { result } = renderAuth();

    await act(() => result.current.login(testUser.email, PASSWORD));

    expect(result.current).toMatchObject({ status: 'authenticated', user: testUser });
    expect(hasStoredSession()).toBe(true);
  });

  it('passes on a failed login and stays logged out', async () => {
    const { result } = renderAuth();

    const error = await act(() => result.current.login(testUser.email, 'wrong').catch((e) => e));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, message: 'Invalid email or password' });
    expect(result.current.status).toBe('unauthenticated');
    expect(backend.calls).toEqual(['post /auth/login']);
  });

  it('logs out on the backend and clears the session', async () => {
    const { result } = renderAuth();
    await act(() => result.current.login(testUser.email, PASSWORD));

    await act(() => result.current.logout());

    expect(result.current.status).toBe('unauthenticated');
    expect(getAccessToken()).toBeNull();
    expect(hasStoredSession()).toBe(false);
    expect(backend.refreshTokens.size).toBe(0);
  });

  it('logs out locally even when the backend is unreachable', async () => {
    const { result } = renderAuth();
    await act(() => result.current.login(testUser.email, PASSWORD));
    backend.unreachable.add('post /auth/logout');

    await act(() => result.current.logout());

    expect(result.current.status).toBe('unauthenticated');
    expect(hasStoredSession()).toBe(false);
  });

  it('logs out when the session expires while the app is open', async () => {
    const { result } = renderAuth();
    await act(() => result.current.login(testUser.email, PASSWORD));

    act(() => clearSession());

    expect(result.current).toMatchObject({ status: 'unauthenticated', user: null });
  });

  it('throws when used outside AuthProvider', () => {
    expect(() => renderHook(useAuth)).toThrow('useAuth must be used inside AuthProvider');
  });
});
