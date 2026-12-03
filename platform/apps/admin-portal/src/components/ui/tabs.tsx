/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 *
 * The list scrolls sideways on narrow screens instead of wrapping or overflowing.
 */
import * as React from 'react';
import { Tabs as TB } from 'radix-ui';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------- Tabs
export const Tabs = TB.Root;

export const TabsList = ({ className, ...p }: React.ComponentProps<typeof TB.List>) => (
  <TB.List
    className={cn(
      'scrollbar-none inline-flex h-8.5 max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border bg-muted/70 p-[3px] text-muted-foreground',
      className,
    )}
    {...p}
  />
);

export const TabsTrigger = ({ className, ...p }: React.ComponentProps<typeof TB.Trigger>) => (
  <TB.Trigger
    className={cn(
      'inline-flex h-full shrink-0 items-center justify-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-[0_1px_2px_rgb(15_23_42/0.08),0_0_0_1px_rgb(15_23_42/0.04)] dark:data-[state=active]:shadow-[0_1px_2px_rgb(0_0_0/0.4),0_0_0_1px_rgb(255_255_255/0.05)] [&_svg]:size-3.5',
      className,
    )}
    {...p}
  />
);

export const TabsContent = ({ className, ...p }: React.ComponentProps<typeof TB.Content>) => (
  <TB.Content className={cn('mt-4 animate-fade-up outline-none', className)} {...p} />
);
