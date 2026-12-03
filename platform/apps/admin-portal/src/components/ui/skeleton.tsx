/**
 * shadcn/ui Skeleton with a soft shimmer sweep (falls back to a static block with reduced motion).
 */
import * as React from 'react';
import { cn } from '@/lib/utils';

export const Skeleton = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    aria-hidden
    className={cn(
      'animate-shimmer rounded-md bg-[linear-gradient(90deg,var(--muted)_0%,color-mix(in_oklab,var(--muted)_55%,var(--card))_50%,var(--muted)_100%)] bg-[length:200%_100%]',
      className,
    )}
    {...p}
  />
);
