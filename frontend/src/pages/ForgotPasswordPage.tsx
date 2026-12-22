import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { AuthLayout } from '../components/AuthLayout';
import { FormAlert } from '../components/FormAlert';
import { SubmitButton } from '../components/SubmitButton';
import { TextField } from '../components/TextField';
import { requestPasswordReset } from '../services/auth';
import { applyApiError } from '../utils/formErrors';
import { emailSchema } from '../utils/validation';

const schema = z.object({ email: emailSchema });

const backToLogin = (
  <p>
    <Link to="/login" className="font-medium text-teal-700 underline">
      Back to log in
    </Link>
  </p>
);

export function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), mode: 'onTouched' });

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(null);
    try {
      await requestPasswordReset(email);
      setSentTo(email);
    } catch (error) {
      setFormError(applyApiError(error, setError, ['email']));
    }
  });

  if (sentTo) {
    // The backend gives the same answer whether or not the email is registered, and so do we.
    return (
      <AuthLayout title="Check your email" footer={backToLogin}>
        <FormAlert tone="success">
          If there's an account for <strong>{sentTo}</strong>, we've sent a link to reset your
          password. The link works for 1 hour.
        </FormAlert>
        <button
          type="button"
          onClick={() => setSentTo(null)}
          className="min-h-12 w-full rounded-xl text-sm font-medium text-teal-700 underline"
        >
          Use a different email
        </button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      description="Enter your email and we'll send you a link to choose a new one."
      footer={backToLogin}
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
        <SubmitButton loading={isSubmitting} loadingLabel="Sending…">
          Send reset link
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
