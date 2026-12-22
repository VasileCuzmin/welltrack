import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { z } from 'zod';
import { AuthLayout } from '../components/AuthLayout';
import { FormAlert } from '../components/FormAlert';
import { SubmitButton } from '../components/SubmitButton';
import { TextField } from '../components/TextField';
import { useAuth } from '../hooks/useAuth';
import { applyApiError } from '../utils/formErrors';
import { emailSchema } from '../utils/validation';

const schema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
});

/** State another page can pass to /login, e.g. after a password reset. */
export interface LoginPageState {
  notice?: string;
}

export function LoginPage() {
  const { login } = useAuth();
  const notice = (useLocation().state as LoginPageState | null)?.notice;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), mode: 'onTouched' });

  // On success the route guard moves on to the page the user first asked for.
  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null);
    try {
      await login(email, password);
    } catch (error) {
      setFormError(applyApiError(error, setError, ['email', 'password']));
    }
  });

  return (
    <AuthLayout
      title="Log in"
      footer={
        <p>
          New to WellTrack?{' '}
          <Link to="/register" className="font-medium text-teal-700 underline">
            Create an account
          </Link>
        </p>
      }
    >
      {notice && !formError && <FormAlert tone="success">{notice}</FormAlert>}
      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="text-right text-sm">
          <Link to="/forgot-password" className="text-teal-700 underline">
            Forgot your password?
          </Link>
        </div>
        <SubmitButton loading={isSubmitting} loadingLabel="Logging in…">
          Log in
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
