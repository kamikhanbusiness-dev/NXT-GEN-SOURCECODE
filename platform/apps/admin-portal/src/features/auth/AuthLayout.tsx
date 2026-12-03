import type * as React from 'react';
import { Logo } from '@/components/brand/Logo';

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
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-4 py-10">
      {/* Soft brand glow + fading grid */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand-blue)_22%,transparent),transparent)] blur-2xl" />
        <div className="absolute -bottom-48 left-[60%] h-[360px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand-red)_12%,transparent),transparent)] blur-2xl" />
        <div className="absolute inset-0 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_center,black_15%,transparent_65%)] opacity-50" />
      </div>
      <div className="relative w-full max-w-[380px] animate-fade-up">
        <div className="mb-7 flex flex-col items-center text-center">
          <Logo size="lg" />
          <h1 className="mt-7 text-lg font-semibold tracking-[-0.02em]">{title}</h1>
          {subtitle && <p className="mt-1 text-[12.5px] text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border bg-card/90 p-5 shadow-pop backdrop-blur-sm sm:p-6">{children}</div>
        {footer && <div className="mt-6 text-center text-[11.5px] text-muted-foreground">{footer}</div>}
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
          ? 'animate-in rounded-lg border border-destructive/20 bg-destructive/8 px-3 py-2 text-[12.5px] text-destructive'
          : 'animate-in rounded-lg border border-success/20 bg-success/8 px-3 py-2 text-[12.5px] text-success'
      }
    >
      {children}
    </p>
  );
}
