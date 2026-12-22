import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearSession, hasStoredSession } from '../services/session';
import { PASSWORD, RESET_TOKEN, TAKEN_EMAIL, fakeBackend, testUser } from '../test/fakeBackend';
import { currentPath, renderApp } from '../test/renderApp';

let backend: ReturnType<typeof fakeBackend>;
const user = userEvent.setup();

const field = (label: string) => screen.getByLabelText(label);
const fill = async (values: Record<string, string>) => {
  for (const [label, value] of Object.entries(values)) {
    await user.type(field(label), value);
  }
};
const click = (name: string) => user.click(screen.getByRole('button', { name }));
const alert = () => screen.findByRole('alert');
const dashboard = () => screen.findByText(`Welcome, ${testUser.displayName}.`);

beforeEach(() => {
  clearSession();
  localStorage.clear();
  backend = fakeBackend();
});

describe('LoginPage', () => {
  beforeEach(() => renderApp('/login'));

  it('logs in and opens the dashboard', async () => {
    await fill({ Email: ` ${testUser.email} `, Password: PASSWORD });
    await click('Log in');

    expect(await dashboard()).toBeInTheDocument();
    expect(backend.lastBody['post /auth/login']).toEqual({
      email: testUser.email,
      password: PASSWORD,
    });
  });

  it('checks the fields before sending anything', async () => {
    await fill({ Email: 'not-an-email' });
    await click('Log in');

    expect(field('Email')).toHaveAccessibleDescription('Enter a valid email address');
    expect(field('Password')).toHaveAccessibleDescription('Enter your password');
    expect(field('Password')).toBeInvalid();
    expect(backend.calls).toEqual([]);
  });

  it('shows the error from the backend for a wrong password', async () => {
    await fill({ Email: testUser.email, Password: 'wrong horse' });
    await click('Log in');

    expect(await alert()).toHaveTextContent('Invalid email or password');
    expect(currentPath()).toBe('/login');
  });

  it('explains when the backend is unreachable', async () => {
    backend.unreachable.add('post /auth/login');
    await fill({ Email: testUser.email, Password: PASSWORD });
    await click('Log in');

    expect(await alert()).toHaveTextContent(/check your connection/i);
  });

  it('disables the button and shows progress while logging in', async () => {
    const release = backend.hold('post /auth/login');
    await fill({ Email: testUser.email, Password: PASSWORD });
    await click('Log in');

    const button = screen.getByRole('button', { name: 'Logging in…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');

    release();
    expect(await dashboard()).toBeInTheDocument();
  });

  it('links to password reset', async () => {
    await user.click(screen.getByRole('link', { name: 'Forgot your password?' }));
    expect(currentPath()).toBe('/forgot-password');
  });
});

describe('RegisterPage', () => {
  beforeEach(() => renderApp('/register'));

  const passwords = { Password: 'new battery staple', 'Confirm password': 'new battery staple' };

  it("creates an account with the browser's time zone and opens the dashboard", async () => {
    await fill({ Email: 'new@example.com', ...passwords });
    await click('Create account');

    expect(await dashboard()).toBeInTheDocument();
    expect(backend.lastBody['post /auth/register']).toEqual({
      email: 'new@example.com',
      password: 'new battery staple',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    expect(hasStoredSession()).toBe(true);
  });

  it('requires matching passwords of at least 8 characters', async () => {
    await fill({ Email: 'new@example.com', Password: 'short', 'Confirm password': 'other' });
    await click('Create account');

    expect(field('Password')).toHaveAccessibleDescription('Use at least 8 characters');
    expect(field('Confirm password')).toHaveAccessibleDescription("Passwords don't match");
    expect(backend.calls).toEqual([]);
  });

  it('rejects passwords over 72 bytes, as the backend does', async () => {
    const long = 'é'.repeat(37);
    await fill({ Email: 'new@example.com', Password: long, 'Confirm password': long });
    await click('Create account');

    expect(field('Password')).toHaveAccessibleDescription('Use at most 72 characters');
  });

  it('shows a taken email next to the email field', async () => {
    await fill({ Email: TAKEN_EMAIL, ...passwords });
    await click('Create account');

    await waitFor(() =>
      expect(field('Email')).toHaveAccessibleDescription(
        'An account with this email already exists',
      ),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('ForgotPasswordPage', () => {
  beforeEach(() => renderApp('/forgot-password'));

  it('sends a reset link and says so without revealing whether the account exists', async () => {
    await fill({ Email: 'someone@example.com' });
    await click('Send reset link');

    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      "If there's an account for someone@example.com, we've sent a link",
    );
    expect(backend.lastBody['post /auth/forgot-password']).toEqual({
      email: 'someone@example.com',
    });
  });

  it('lets the user try another email', async () => {
    await fill({ Email: 'someone@example.com' });
    await click('Send reset link');
    await click('Use a different email');

    expect(field('Email')).toBeInTheDocument();
  });

  it('requires a valid email', async () => {
    await click('Send reset link');
    expect(field('Email')).toHaveAccessibleDescription('Enter your email address');
    expect(backend.calls).toEqual([]);
  });
});

describe('ResetPasswordPage', () => {
  const passwords = {
    'New password': 'new battery staple',
    'Confirm new password': 'new battery staple',
  };

  it('saves the new password and returns to the login page with a confirmation', async () => {
    renderApp(`/reset-password?token=${RESET_TOKEN}`);
    await fill(passwords);
    await click('Save new password');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Your password has been changed');
    expect(backend.lastBody['post /auth/reset-password']).toEqual({
      token: RESET_TOKEN,
      password: 'new battery staple',
    });
  });

  it('logs out a user who was logged in, since the reset ended their session', async () => {
    localStorage.setItem('welltrack.refreshToken', backend.issueSession().refreshToken);
    renderApp(`/reset-password?token=${RESET_TOKEN}`);
    await fill(passwords);
    await click('Save new password');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(hasStoredSession()).toBe(false);
  });

  it('offers a new link when the token is expired or used', async () => {
    renderApp('/reset-password?token=expired');
    await fill(passwords);
    await click('Save new password');

    expect(await alert()).toHaveTextContent('Invalid or expired reset token');
    await user.click(screen.getByRole('link', { name: 'Request a new link' }));
    expect(currentPath()).toBe('/forgot-password');
  });

  it('explains a link without a token', async () => {
    renderApp('/reset-password');
    expect(await alert()).toHaveTextContent('This link is incomplete');
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
  });

  it('requires matching passwords', async () => {
    renderApp(`/reset-password?token=${RESET_TOKEN}`);
    await fill({ 'New password': 'new battery staple', 'Confirm new password': 'different' });
    await click('Save new password');

    expect(field('Confirm new password')).toHaveAccessibleDescription("Passwords don't match");
    expect(backend.calls).toEqual([]);
  });
});
