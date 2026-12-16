import * as React from 'react';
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
  // Auth is always a light form beside a dark brand panel — ignore the portal theme while here.
  React.useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains('dark');
    root.classList.remove('dark');
    return () => {
      if (wasDark) root.classList.add('dark');
    };
  }, []);

  return (
    <div className="relative grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      {/* Left: brand panel (Aceternity-inspired atmosphere) */}
      <aside className="relative hidden overflow-hidden bg-[#07090f] text-white lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-12 xl:px-16">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(74,161,216,0.22),transparent_55%),radial-gradient(ellipse_at_90%_85%,rgba(200,54,58,0.14),transparent_50%)]" />
          <div className="absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
          <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(rgba(255,255,255,0.14)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse_at_70%_40%,black_10%,transparent_60%)]" />
          <div className="absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-[color-mix(in_oklab,var(--brand-blue)_28%,transparent)] blur-3xl" />
          <div className="absolute -right-16 bottom-10 h-56 w-56 rounded-full bg-[color-mix(in_oklab,var(--brand-red)_20%,transparent)] blur-3xl" />
        </div>

        <div className="relative animate-fade-up">
          <Logo size="lg" tone="dark" caption="Admin portal" />
        </div>

        <div className="relative max-w-md animate-fade-up [animation-delay:80ms]">
          <p className="font-brand text-[2.35rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-white xl:text-[2.75rem]">
            NXTGEN
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-white/65">
            Run enquiries, prices and the live website from one calm workspace.
          </p>
          <div className="mt-8 flex items-center gap-3 text-[11.5px] font-medium tracking-[0.14em] text-white/45 uppercase">
            <span className="h-px w-8 bg-gradient-to-r from-[#4aa1d8] to-transparent" />
            Hub
          </div>
        </div>

        <p className="relative text-[11.5px] text-white/35">NXTGEN Air Conditioning · Nottinghamshire</p>
      </aside>

      {/* Right: form panel */}
      <main className="relative flex min-h-dvh flex-col justify-center overflow-hidden bg-background px-5 py-10 sm:px-8">
        <div aria-hidden className="pointer-events-none absolute inset-0 lg:hidden">
          <div className="absolute -top-32 left-1/2 h-[320px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand-blue)_18%,transparent),transparent)] blur-2xl" />
          <div className="absolute inset-0 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_center,black_12%,transparent_70%)] opacity-40" />
        </div>

        <div className="relative mx-auto w-full max-w-[400px] animate-fade-up">
          <div className="mb-8 lg:hidden">
            <Logo size="lg" />
          </div>

          <div className="mb-6">
            <h1 className="text-[1.35rem] font-semibold tracking-[-0.025em] text-foreground sm:text-xl">{title}</h1>
            {subtitle && <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{subtitle}</p>}
          </div>

          <div className="rounded-2xl border border-border/80 bg-card/95 p-5 shadow-pop backdrop-blur-sm sm:p-6">
            {children}
          </div>

          {footer && <div className="mt-6 text-center text-[11.5px] text-muted-foreground">{footer}</div>}
        </div>
      </main>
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
