import * as React from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { hasRole, type AdminRole } from '@nxtgen/shared-types';
import { supabase } from './supabase';
import { ApiError, call, client } from './api';

export interface Me {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
}

interface AuthState {
  status: 'loading' | 'signed_out' | 'no_access' | 'ready';
  session: Session | null;
  me: Me | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Emails a password-reset link to /auth/reset. Resolves the same whether or not the email has an account. */
  requestPasswordReset(email: string): Promise<void>;
  /** Sets the password of the signed-in user (after an invite or reset link). */
  setPassword(password: string): Promise<void>;
  can(role: AdminRole): boolean;
}

const AuthContext = React.createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = React.useState<Session | null>(null);
  const [booted, setBooted] = React.useState(false);

  React.useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setBooted(true);
    });
    // Fires on sign-in, sign-out and every silent token refresh.
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'SIGNED_OUT') qc.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);

  const meQuery = useQuery({
    queryKey: ['me', session?.user.id],
    enabled: !!session,
    retry: (n, e) => !(e instanceof ApiError && (e.status === 401 || e.status === 403)) && n < 2,
    staleTime: 5 * 60_000,
    queryFn: () => call(() => client.GET('/admin/v1/me')) as Promise<Me>,
  });

  const status: AuthState['status'] =
    !booted || (session && meQuery.isPending)
      ? 'loading'
      : !session
        ? 'signed_out'
        : meQuery.error instanceof ApiError && meQuery.error.status === 403
          ? 'no_access'
          : meQuery.data
            ? 'ready'
            : 'loading';

  const value = React.useMemo<AuthState>(
    () => ({
      status,
      session,
      me: meQuery.data ?? null,
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error)
          throw new Error(
            error.message === 'Invalid login credentials' ? 'Email or password is incorrect' : error.message,
          );
      },
      async signOut() {
        await supabase.auth.signOut();
      },
      async requestPasswordReset(email) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/reset`,
        });
        // Only surface rate limiting; anything else would reveal whether the email has an account.
        if (error?.status === 429) throw new Error('Too many requests. Wait a minute and try again.');
      },
      async setPassword(password) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error)
          throw new Error(
            error.code === 'same_password' ? 'Choose a password different from your current one' : error.message,
          );
      },
      can: (role) => hasRole(meQuery.data?.role, role),
    }),
    [status, session, meQuery.data],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Renders children only for users with at least `role` (UI hint; the API enforces it). */
export function RequireRole({
  role,
  children,
  fallback = null,
}: {
  role: AdminRole;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return useAuth().can(role) ? <>{children}</> : <>{fallback}</>;
}
