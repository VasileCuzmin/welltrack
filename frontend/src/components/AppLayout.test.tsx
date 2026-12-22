import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearSession, hasStoredSession } from '../services/session';
import { fakeBackend, testUser } from '../test/fakeBackend';
import { currentPath, renderApp } from '../test/renderApp';
import { findNavItem } from './navItems';
import { initials } from '../utils/initials';

let backend: ReturnType<typeof fakeBackend>;
const user = userEvent.setup();

/** Renders the app logged in, at a path, and waits for the layout. */
async function renderLoggedIn(path: string) {
  localStorage.setItem('welltrack.refreshToken', backend.issueSession().refreshToken);
  renderApp(path);
  await screen.findByRole('button', { name: 'Account menu' });
}

// Both the sidebar and the tab bar are rendered; CSS shows one depending on the screen width.
const navigations = () => screen.getAllByRole('navigation', { name: 'Main' });
const heading = () => screen.getByRole('heading', { level: 1 });
const openMenu = () => user.click(screen.getByRole('button', { name: 'Account menu' }));

beforeEach(() => {
  clearSession();
  localStorage.clear();
  backend = fakeBackend();
});

describe('navigation', () => {
  it('shows the four sections in both the sidebar and the tab bar', async () => {
    await renderLoggedIn('/');

    expect(navigations()).toHaveLength(2);
    for (const nav of navigations()) {
      const links = within(nav).getAllByRole('link');
      expect(links.map((link) => link.textContent)).toEqual([
        'Home',
        'History',
        'Trends',
        'Settings',
      ]);
    }
  });

  it.each([
    ['History', '/history', 'History'],
    ['Trends', '/trends', 'Trends'],
    ['Settings', '/settings', 'Settings'],
    ['Home', '/', 'WellTrack'],
  ])('opens %s, marking it as the current page', async (label, path, title) => {
    await renderLoggedIn(label === 'Home' ? '/history' : '/');
    const [sidebar, tabBar] = navigations();

    await user.click(within(tabBar!).getByRole('link', { name: label }));

    expect(currentPath()).toBe(path);
    expect(heading()).toHaveTextContent(title);
    for (const nav of [sidebar!, tabBar!]) {
      expect(within(nav).getByRole('link', { name: label })).toHaveAttribute(
        'aria-current',
        'page',
      );
    }
  });

  it('marks only one section as current on the dashboard', async () => {
    await renderLoggedIn('/');
    const current = within(navigations()[0]!).getAllByRole('link', { current: 'page' });
    expect(current.map((link) => link.textContent)).toEqual(['Home']);
  });

  it('sets the browser tab title', async () => {
    await renderLoggedIn('/trends');
    expect(document.title).toBe('Trends · WellTrack');
  });
});

describe('account menu', () => {
  it("shows the user's initials, then their name and email when opened", async () => {
    await renderLoggedIn('/');
    const button = screen.getByRole('button', { name: 'Account menu' });
    expect(button).toHaveTextContent('S');
    expect(button).toHaveAttribute('aria-expanded', 'false');

    await openMenu();

    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(testUser.displayName)).toBeInTheDocument();
    expect(screen.getByText(testUser.email)).toBeInTheDocument();
  });

  it('closes on Escape and returns focus to the button', async () => {
    await renderLoggedIn('/');
    await openMenu();

    await user.keyboard('{Escape}');

    expect(screen.queryByText(testUser.email)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveFocus();
  });

  it('closes when clicking elsewhere', async () => {
    await renderLoggedIn('/');
    await openMenu();

    await user.click(heading());

    expect(screen.queryByText(testUser.email)).not.toBeInTheDocument();
  });

  it('opens Settings and closes', async () => {
    await renderLoggedIn('/');
    await openMenu();

    const menu = screen.getByRole('group', { name: 'Account' });
    await user.click(within(menu).getByRole('link', { name: 'Settings' }));

    expect(currentPath()).toBe('/settings');
    expect(screen.queryByRole('group', { name: 'Account' })).not.toBeInTheDocument();
  });

  it('logs out and returns to the login page', async () => {
    await renderLoggedIn('/');
    await openMenu();

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(hasStoredSession()).toBe(false);
    expect(backend.refreshTokens.size).toBe(0);
  });
});

describe('initials', () => {
  it.each([
    ['Sarah M.', 'SM'],
    ['sam', 'S'],
    ['Ana Maria  Popescu', 'AP'],
    ['Élodie', 'É'],
    ['  ', '?'],
  ])('%j becomes %j', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe('findNavItem', () => {
  it.each([
    ['/', 'Home'],
    ['/settings/symptoms', 'Settings'],
    ['/historyx', undefined],
    ['/unknown', undefined],
  ])('matches %s to %s', (path, label) => {
    expect(findNavItem(path)?.label).toBe(label);
  });
});
