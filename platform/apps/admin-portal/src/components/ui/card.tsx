/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 */
import * as React from 'react';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------- Surfaces
export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'rounded-xl border bg-card text-card-foreground shadow-card transition-[border-color,box-shadow]',
      className,
    )}
    {...p}
  />
);

export const CardHeader = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col gap-0.5 p-4 pb-3 sm:p-5 sm:pb-3', className)} {...p} />
);

export const CardTitle = ({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h3 className={cn('text-[13.5px] font-semibold tracking-[-0.01em]', className)} {...p} />
);

export const CardDescription = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={cn('text-[12.5px] text-muted-foreground', className)} {...p} />
);

export const CardContent = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('p-4 pt-0 sm:p-5 sm:pt-0', className)} {...p} />
);

export const CardFooter = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex items-center gap-2 border-t px-4 py-3 sm:px-5', className)} {...p} />
);
