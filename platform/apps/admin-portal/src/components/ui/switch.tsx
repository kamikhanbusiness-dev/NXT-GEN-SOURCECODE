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
      'peer inline-flex h-[18px] w-8 shrink-0 items-center rounded-full border border-transparent bg-input shadow-[inset_0_1px_2px_rgb(15_23_42/0.08)] transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary',
      className,
    )}
    {...p}
  >
    <SW.Thumb className="pointer-events-none block size-3.5 translate-x-0.5 rounded-full bg-white shadow-[0_1px_3px_rgb(15_23_42/0.25)] transition-transform duration-200 ease-[cubic-bezier(0.2,0.9,0.3,1)] data-[state=checked]:translate-x-[15px]" />
  </SW.Root>
);
