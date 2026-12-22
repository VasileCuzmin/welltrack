import type { ReactNode } from 'react';

interface FormAlertProps {
  tone: 'error' | 'success';
  children: ReactNode;
}

/** A message about the whole form, announced to screen readers when it appears. */
export function FormAlert({ tone, children }: FormAlertProps) {
  const colors =
    tone === 'error'
      ? 'bg-red-50 text-red-800 ring-red-200'
      : 'bg-teal-50 text-teal-800 ring-teal-200';
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`mb-4 rounded-xl px-4 py-3 text-sm ring-1 ${colors}`}
    >
      {children}
    </div>
  );
}
