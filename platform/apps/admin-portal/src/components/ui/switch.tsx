/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 */
import * as React from 'react';
import { Switch as SW } from 'radix-ui';
import { cn } from '@/lib/utils';

export const Switch = ({ className, ...p }: React.ComponentProps<typeof SW.Root>) => (
  <SW.Root
    className={cn(
      'inline-flex h-5 w-9 shrink-0 items-center rounded-full border-2 border-transparent bg-input transition-colors data-[state=checked]:bg-primary',
      className,
    )}
    {...p}
  >
    <SW.Thumb className="pointer-events-none block size-4 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-4" />
  </SW.Root>
);
