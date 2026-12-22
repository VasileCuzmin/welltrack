import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { AuthLayout } from '../components/AuthLayout';
import { FormAlert } from '../components/FormAlert';
import { SubmitButton } from '../components/SubmitButton';
import { TextField } from '../components/TextField';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/api';
import { applyApiError } from '../utils/formErrors';
import {
  detectTimeZone,
  emailSchema,
  newPasswordFields,
  passwordsMatch,
} from '../utils/validation';

const schema = z.object({ email: emailSchema, ...newPasswordFields }).refine(...passwordsMatch);

export function RegisterPage() {
  const { register: createAccount } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), mode: 'onTouched' });

  // On success the route guard moves on to the dashboard.
  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null);
    try {
      await createAccount({ email, password, timezone: detectTimeZone() });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError('email', { type: 'server', message: 'An account with this email already exists' });
        return;
      }
      setFormError(applyApiError(error, setError, ['email', 'password']));
    }
  });

  return (
    <AuthLayout
      title="Create your account"
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-teal-700 underline">
            Log in
          </Link>
        </p>
      }
    >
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
          autoComplete="new-password"
          hint="At least 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <SubmitButton loading={isSubmitting} loadingLabel="Creating account…">
          Create account
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
