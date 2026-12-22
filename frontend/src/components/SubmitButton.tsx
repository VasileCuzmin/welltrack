import type { ReactNode } from 'react';

interface SubmitButtonProps {
  loading: boolean;
  /** Shown instead of the label while loading, e.g. "Logging in…". */
  loadingLabel: string;
  children: ReactNode;
}

/** Full-width submit button that is disabled and shows progress while the form is sending. */
export function SubmitButton({ loading, loadingLabel, children }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={loading}
      aria-busy={loading}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-base font-medium text-white hover:bg-teal-700 focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-teal-400"
    >
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
        />
      )}
      {loading ? loadingLabel : children}
    </button>
  );
}
