/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 */
import * as React from 'react';
import { Tabs as TB } from 'radix-ui';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------- Tabs
export const Tabs = TB.Root;

export const TabsList = ({ className, ...p }: React.ComponentProps<typeof TB.List>) => (
  <TB.List
    className={cn(
      'inline-flex h-9 items-center gap-0.5 rounded-lg border bg-muted/60 p-0.5 text-muted-foreground',
      className,
    )}
    {...p}
  />
);

export const TabsTrigger = ({ className, ...p }: React.ComponentProps<typeof TB.Trigger>) => (
  <TB.Trigger
    className={cn(
      'inline-flex h-full items-center justify-center gap-1.5 rounded-md px-3 text-[13px] font-medium whitespace-nowrap transition-all hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-card [&_svg]:size-3.5',
      className,
    )}
    {...p}
  />
);

export const TabsContent = ({ className, ...p }: React.ComponentProps<typeof TB.Content>) => (
  <TB.Content className={cn('mt-4', className)} {...p} />
);
