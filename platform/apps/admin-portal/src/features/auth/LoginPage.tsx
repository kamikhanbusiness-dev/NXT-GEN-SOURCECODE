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
import { BrandMark } from '@/app/layout/Sidebar';

const schema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'Passwords are at least 8 characters'),
});
type Values = z.infer<typeof schema>;

export function LoginPage() {
  const { status, signIn, signOut } = useAuth();
  const location = useLocation();
  const [error, setError] = React.useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (status === 'ready') return <Navigate to={from} replace />;

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      await signIn(v.email, v.password);
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-background p-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)] opacity-60"
      />
      <div className="relative w-full max-w-[380px] animate-pop">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandMark className="size-11 rounded-xl text-base" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight">Sign in to NXTGEN Admin</h1>
          <p className="mt-1 text-[13.5px] text-muted-foreground">Manage enquiries, prices and the website.</p>
        </div>
        <div className="rounded-2xl border bg-card p-6 shadow-pop">
          {status === 'no_access' ? (
            <div role="alert" className="space-y-3 text-center text-[13.5px]">
              <p>
                Your account is signed in but does not have access to the admin portal. Ask a super admin to invite you.
              </p>
              <Button variant="outline" onClick={() => void signOut()}>
                Use a different account
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="grid gap-4" noValidate>
              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/20 bg-destructive/8 px-3 py-2 text-[13px] text-destructive"
                >
                  {error}
                </p>
              )}
              <FormRow label="Email" htmlFor="email" error={form.formState.errors.email?.message}>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  autoFocus
                  placeholder="you@nxtgenaircon.co.uk"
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
          )}
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Forgotten your password? Ask a super admin to send a new invite.
        </p>
      </div>
    </div>
  );
}
