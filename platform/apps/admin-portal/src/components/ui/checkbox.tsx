/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 */
import * as React from 'react';
import { Checkbox as CB } from 'radix-ui';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Checkbox = ({ className, ...p }: React.ComponentProps<typeof CB.Root>) => (
  <CB.Root
    className={cn(
      'peer grid size-4 shrink-0 place-items-center rounded-[5px] border border-input bg-card shadow-card transition-[background-color,border-color,box-shadow] duration-150 hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground',
      className,
    )}
    {...p}
  >
    <CB.Indicator className="group grid animate-pop place-items-center">
      {p.checked === 'indeterminate' ? (
        <Minus className="size-3" strokeWidth={3} />
      ) : (
        <Check className="size-3" strokeWidth={3.25} />
      )}
    </CB.Indicator>
  </CB.Root>
);
