import * as React from 'react';
import { Navigate, useLocation } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormRow } from '@/components/common/FormRow';
import { useAuth } from '@/lib/auth';
import { AuthLayout, FormAlert } from './AuthLayout';

const signInSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
const resetSchema = z.object({ email: z.email('Enter a valid email address') });

export function LoginPage() {
  const { status, signOut } = useAuth();
  const location = useLocation();
  const [mode, setMode] = React.useState<'sign_in' | 'forgot'>('sign_in');
  const [email, setEmail] = React.useState('');
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (status === 'ready') return <Navigate to={from} replace />;

  if (status === 'no_access') {
    return (
      <AuthLayout title="Sign in to NXTGEN Admin">
        <div role="alert" className="space-y-3 text-center text-[13.5px]">
          <p>
            Your account is signed in but does not have access to the admin portal. Ask a super admin to invite you.
          </p>
          <Button variant="outline" onClick={() => void signOut()}>
            Use a different account
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return mode === 'sign_in' ? (
    <SignInForm email={email} onForgot={(e) => (setEmail(e), setMode('forgot'))} />
  ) : (
    <ForgotForm email={email} onBack={(e) => (setEmail(e), setMode('sign_in'))} />
  );
}

function SignInForm({ email, onForgot }: { email: string; onForgot(email: string): void }) {
  const { signIn } = useAuth();
  const [error, setError] = React.useState<string | null>(null);
  const form = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email, password: '' },
  });

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      await signIn(v.email, v.password);
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <AuthLayout
      title="Sign in to NXTGEN Admin"
      subtitle="Manage enquiries, prices and the website."
      footer={
        <button
          type="button"
          className="underline-offset-4 hover:underline"
          onClick={() => onForgot(form.getValues('email'))}
        >
          Forgot your password?
        </button>
      }
    >
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        {error && <FormAlert>{error}</FormAlert>}
        <FormRow label="Email" htmlFor="email" error={form.formState.errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            autoFocus
            placeholder="you@nxtgenairconltd.com"
            aria-invalid={!!form.formState.errors.email}
            {...form.register('email')}
          />
        </FormRow>
        <FormRow label="Password" htmlFor="password" error={form.formState.errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!form.formState.errors.password}
            {...form.register('password')}
          />
        </FormRow>
        <Button type="submit" size="lg" className="mt-1 w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}

function ForgotForm({ email, onBack }: { email: string; onBack(email: string): void }) {
  const { requestPasswordReset } = useAuth();
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const form = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { email } });

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      await requestPasswordReset(v.email);
      setSentTo(v.email);
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={
        <button
          type="button"
          className="underline-offset-4 hover:underline"
          onClick={() => onBack(form.getValues('email'))}
        >
          Back to sign in
        </button>
      }
    >
      {sentTo ? (
        <FormAlert tone="success">
          If {sentTo} has an admin account, a reset link is on its way. It works once and expires after an hour. Check
          spam if it doesn't arrive within a few minutes.
        </FormAlert>
      ) : (
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          {error && <FormAlert>{error}</FormAlert>}
          <FormRow label="Email" htmlFor="reset-email" error={form.formState.errors.email?.message}>
            <Input
              id="reset-email"
              type="email"
              autoComplete="username"
              autoFocus
              aria-invalid={!!form.formState.errors.email}
              {...form.register('email')}
            />
          </FormRow>
          <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
            Email me a reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
