/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 */
import * as React from 'react';
import { Checkbox as CB } from 'radix-ui';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Checkbox = ({ className, ...p }: React.ComponentProps<typeof CB.Root>) => (
  <CB.Root
    className={cn(
      'peer size-4 shrink-0 rounded-sm border border-input bg-card data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground',
      className,
    )}
    {...p}
  >
    <CB.Indicator className="flex items-center justify-center">
      <Check className="size-3.5" strokeWidth={3} />
    </CB.Indicator>
  </CB.Root>
);
