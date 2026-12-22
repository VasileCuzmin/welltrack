import type { ReactNode } from 'react';

interface AuthLayoutProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** Links shown under the card, such as "Create an account". */
  footer?: ReactNode;
}

/** Centered card used by the login, registration and password pages. */
export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <p className="mb-6 text-2xl font-semibold text-teal-700">WellTrack</p>
      <div className="ring-sage-200 w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm ring-1 sm:p-8">
        <h1 className="text-xl font-semibold text-stone-800">{title}</h1>
        {description && <p className="mt-2 text-sm text-stone-600">{description}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-6 space-y-2 text-center text-sm text-stone-600">{footer}</div>}
    </main>
  );
}
