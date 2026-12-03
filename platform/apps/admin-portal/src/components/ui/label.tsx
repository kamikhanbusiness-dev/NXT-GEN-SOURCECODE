/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 */
import * as React from 'react';
import { Label as LB } from 'radix-ui';
import { cn } from '@/lib/utils';

export const Label = ({ className, ...p }: React.ComponentProps<typeof LB.Root>) => (
  <LB.Root
    className={cn(
      'text-[12.5px] font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-60',
      className,
    )}
    {...p}
  />
);
