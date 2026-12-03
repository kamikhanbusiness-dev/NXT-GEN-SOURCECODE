import * as React from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormRow } from '@/components/common/FormRow';
import { useAuth } from '@/lib/auth';
import { AuthLayout, FormAlert } from './AuthLayout';

export const MIN_PASSWORD = 10;

const schema = z
  .object({
    password: z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
type Values = z.infer<typeof schema>;

/**
 * Landing page for the links Supabase emails: an admin invite (/auth/accept) or a password reset (/auth/reset).
 * The link signs the user in (supabase-js reads the token from the URL); this page then makes them choose a
 * password so they can sign in again later.
 */
export function SetPasswordPage() {
  const { status, session, setPassword } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isInvite = pathname.startsWith('/auth/accept');
  // Supabase reports bad links in the URL hash, e.g. #error_code=otp_expired&error_description=...
  const [linkError] = React.useState(() => new URLSearchParams(window.location.hash.slice(1)).get('error_description'));
  const [error, setError] = React.useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } });

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      await setPassword(v.password);
      navigate('/', { replace: true });
    } catch (e) {
      setError((e as Error).message);
    }
  });

  const title = isInvite ? 'Welcome to NXTGEN Admin' : 'Choose a new password';
  const subtitle = isInvite ? 'Set a password to finish creating your account.' : undefined;

  if (status === 'loading') {
    return (
      <AuthLayout title={title}>
        <div className="grid place-items-center py-6 text-muted-foreground">
          <Loader2 className="animate-spin" />
        </div>
      </AuthLayout>
    );
  }

  if (!session) {
    return (
      <AuthLayout title="This link has expired" footer={<Link to="/login">Back to sign in</Link>}>
        <div className="grid gap-3 text-[13.5px]">
          <p>
            {linkError ? `${linkError}. ` : ''}
            Links in these emails work once and expire after a while.
          </p>
          <p>
            {isInvite
              ? 'Ask a super admin to send you a new invite, or use “Forgot your password?” on the sign-in page.'
              : 'Request a new link from “Forgot your password?” on the sign-in page.'}
          </p>
          <Button asChild variant="outline">
            <Link to="/login">Go to sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={title} subtitle={subtitle}>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        {error && <FormAlert>{error}</FormAlert>}
        <FormRow label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="username" value={session.user.email ?? ''} readOnly />
        </FormRow>
        <FormRow
          label="New password"
          htmlFor="password"
          hint={`At least ${MIN_PASSWORD} characters`}
          error={form.formState.errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            autoFocus
            aria-invalid={!!form.formState.errors.password}
            {...form.register('password')}
          />
        </FormRow>
        <FormRow label="Confirm password" htmlFor="confirm" error={form.formState.errors.confirm?.message}>
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!form.formState.errors.confirm}
            {...form.register('confirm')}
          />
        </FormRow>
        <Button type="submit" size="lg" className="mt-1 w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
          {isInvite ? 'Set password and continue' : 'Save new password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
