/**
 * Loading states.
 * - <AppSplash/>: full-screen branded loader while the session is restored.
 * - <PageLoader/>: route-level fallback while a screen's code loads: thin progress bar plus a
 *   skeleton of a typical page, so the layout doesn't jump when the screen arrives.
 * - <InlineLoader/>: centred spinner + label inside a card or panel.
 */
import { BrandMark } from '@/components/brand/Logo';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

export function TopProgress({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none fixed inset-x-0 top-0 z-[80] h-0.5 overflow-hidden bg-primary/10', className)}
    >
      <div className="h-full w-1/2 origin-left animate-progress rounded-full bg-gradient-to-r from-brand-blue via-primary to-brand-red" />
    </div>
  );
}

export function AppSplash({ label = 'Loading your workspace' }: { label?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-background" role="status" aria-live="polite">
      <TopProgress />
      <div className="flex animate-in flex-col items-center gap-4">
        <div className="relative">
          <span aria-hidden className="absolute -inset-4 animate-breathe rounded-3xl bg-primary/10 blur-xl" />
          <BrandMark className="relative size-14 animate-breathe rounded-2xl" />
        </div>
        <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
          <Spinner className="size-3.5" />
          {label}…
        </div>
      </div>
    </div>
  );
}

export function PageLoader() {
  return (
    <div role="status" aria-label="Loading" className="animate-in">
      <TopProgress />
      <div className="mb-6 space-y-2.5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3.5 w-full max-w-md" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border bg-card">
        <div className="flex gap-2 border-b p-3">
          <Skeleton className="h-8 w-60" />
          <Skeleton className="ml-auto h-8 w-24" />
        </div>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b px-4 py-3.5 last:border-0">
            <Skeleton className="h-3.5 w-1/4" />
            <Skeleton className="h-3.5 w-1/5" />
            <Skeleton className="hidden h-3.5 w-1/6 sm:block" />
            <Skeleton className="ml-auto h-5 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function InlineLoader({ label = 'Loading', className }: { label?: string; className?: string }) {
  return (
    <div
      role="status"
      className={cn('flex items-center justify-center gap-2 py-12 text-[12.5px] text-muted-foreground', className)}
    >
      <Spinner className="size-4 text-primary" />
      {label}…
    </div>
  );
}
