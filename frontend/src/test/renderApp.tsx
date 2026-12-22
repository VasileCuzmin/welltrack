import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import App from '../App';
import { AuthProvider } from '../context/AuthProvider';

// Fast refresh is irrelevant here: this file is only used by tests.
// eslint-disable-next-line react/only-export-components
function CurrentPath() {
  const { pathname } = useLocation();
  return <div data-testid="path">{pathname}</div>;
}

/**
 * Renders the whole app, with auth, at a URL.
 * @param path - The starting URL, e.g. "/reset-password?token=abc"
 */
export const renderApp = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
        <CurrentPath />
      </AuthProvider>
    </MemoryRouter>,
  );

/** The path the app is showing. */
export const currentPath = () => screen.getByTestId('path').textContent;
