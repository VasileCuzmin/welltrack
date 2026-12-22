import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { AuthLayout } from '../components/AuthLayout';
import { FormAlert } from '../components/FormAlert';
import { SubmitButton } from '../components/SubmitButton';
import { TextField } from '../components/TextField';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/api';
import { resetPassword } from '../services/auth';
import { applyApiError } from '../utils/formErrors';
import { newPasswordFields, passwordsMatch } from '../utils/validation';
import type { LoginPageState } from './LoginPage';

const schema = z.object(newPasswordFields).refine(...passwordsMatch);

const requestNewLink = (
  <Link to="/forgot-password" className="font-medium underline">
    Request a new link
  </Link>
);

/** Opened from the link in a password reset email, which carries the token as `?token=`. */
export function ResetPasswordPage() {
  const token = useSearchParams()[0].get('token');
  const { status, logout } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<{ message: string; linkExpired: boolean } | null>(
    null,
  );
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), mode: 'onTouched' });

  if (!token) {
    return (
      <AuthLayout title="Reset your password">
        <FormAlert tone="error">This link is incomplete. {requestNewLink}.</FormAlert>
      </AuthLayout>
    );
  }

  const onSubmit = handleSubmit(async ({ password }) => {
    setFormError(null);
    try {
      await resetPassword(token, password);
    } catch (error) {
      const message = applyApiError(error, setError, ['password']);
      if (message) {
        // The only 400 without field details is an unknown, used or expired token.
        const linkExpired = error instanceof ApiError && error.status === 400;
        setFormError({ message, linkExpired });
      }
      return;
    }
    // The reset ended every session, including one in this browser.
    if (status === 'authenticated') {
      await logout();
    }
    const state: LoginPageState = {
      notice: 'Your password has been changed. Log in with your new password.',
    };
    await navigate('/login', { replace: true, state });
  });

  return (
    <AuthLayout title="Choose a new password">
      {formError && (
        <FormAlert tone="error">
          {formError.message}
          {formError.linkExpired && <>. {requestNewLink}.</>}
        </FormAlert>
      )}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <SubmitButton loading={isSubmitting} loadingLabel="Saving…">
          Save new password
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
