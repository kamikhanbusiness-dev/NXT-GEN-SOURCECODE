import type * as React from 'react';
import { BrandMark } from '@/app/layout/Sidebar';

/** Shared frame for the signed-out screens (sign in, set password, forgotten password). */
export function AuthLayout({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-background p-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)] opacity-60"
      />
      <div className="relative w-full max-w-[380px] animate-pop">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandMark className="size-11 rounded-xl text-base" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-[13.5px] text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border bg-card p-6 shadow-pop">{children}</div>
        {footer && <div className="mt-6 text-center text-xs text-muted-foreground">{footer}</div>}
      </div>
    </div>
  );
}

export function FormAlert({ tone = 'error', children }: { tone?: 'error' | 'success'; children: React.ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={
        tone === 'error'
          ? 'rounded-lg border border-destructive/20 bg-destructive/8 px-3 py-2 text-[13px] text-destructive'
          : 'rounded-lg border border-emerald-600/20 bg-emerald-600/8 px-3 py-2 text-[13px] text-emerald-700 dark:text-emerald-400'
      }
    >
      {children}
    </p>
  );
}
