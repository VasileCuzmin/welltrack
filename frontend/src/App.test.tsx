import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { AuthProvider } from './context/AuthProvider';
import { clearSession } from './services/session';
import { fakeBackend } from './test/fakeBackend';

let backend: ReturnType<typeof fakeBackend>;

function CurrentPath() {
  const { pathname } = useLocation();
  return <div data-testid="path">{pathname}</div>;
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
        <CurrentPath />
      </AuthProvider>
    </MemoryRouter>,
  );

const currentPath = () => screen.getByTestId('path').textContent;

const restoreSession = () =>
  localStorage.setItem('welltrack.refreshToken', backend.issueSession().refreshToken);

beforeEach(() => {
  clearSession();
  localStorage.clear();
  backend = fakeBackend();
});

describe('routing', () => {
  it('sends logged-out visitors from the dashboard to the login page', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(currentPath()).toBe('/login');
  });

  it('shows a loading screen, then the dashboard, while restoring a session', async () => {
    restoreSession();
    renderAt('/');

    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(await screen.findByText('Welcome, Sam.')).toBeInTheDocument();
    expect(currentPath()).toBe('/');
  });

  it.each(['/login', '/register', '/forgot-password'])(
    'sends logged-in users from %s to the dashboard',
    async (path) => {
      restoreSession();
      renderAt(path);
      expect(await screen.findByText('Welcome, Sam.')).toBeInTheDocument();
      expect(currentPath()).toBe('/');
    },
  );

  it.each(['/register', '/forgot-password', '/reset-password'])(
    'lets logged-out visitors open %s',
    async (path) => {
      renderAt(path);
      expect(await screen.findByRole('heading')).toBeInTheDocument();
      expect(currentPath()).toBe(path);
    },
  );

  it('lets logged-in users open the reset password page from an email', async () => {
    restoreSession();
    renderAt('/reset-password');
    expect(await screen.findByRole('heading', { name: 'Reset password' })).toBeInTheDocument();
  });

  it('sends unknown paths to the dashboard', async () => {
    restoreSession();
    renderAt('/no-such-page');
    expect(await screen.findByText('Welcome, Sam.')).toBeInTheDocument();
    expect(currentPath()).toBe('/');
  });

  it('returns to the login page after logging out', async () => {
    restoreSession();
    renderAt('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(backend.refreshTokens.size).toBe(0);
  });
});
