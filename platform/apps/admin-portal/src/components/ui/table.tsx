/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 */
import * as React from 'react';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------- Table
export const Table = ({ className, ...p }: React.TableHTMLAttributes<HTMLTableElement>) => (
  <div className="scrollbar-thin relative w-full overflow-x-auto">
    <table className={cn('w-full caption-bottom text-[13px]', className)} {...p} />
  </div>
);

export const THead = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <thead className="[&_tr]:border-b" {...p} />;

export const TBody = (p: React.HTMLAttributes<HTMLTableSectionElement>) => (
  <tbody className="[&_tr:last-child]:border-0" {...p} />
);

export const TR = ({ className, ...p }: React.HTMLAttributes<HTMLTableRowElement>) => (
  <tr
    className={cn(
      'border-b border-border/70 transition-colors duration-150 hover:bg-accent/50 data-[state=selected]:bg-secondary/60',
      className,
    )}
    {...p}
  />
);

export const TH = ({ className, ...p }: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th
    className={cn(
      'h-9 bg-muted/50 px-3 text-left align-middle text-[11.5px] font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4',
      className,
    )}
    {...p}
  />
);

export const TD = ({ className, ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={cn('px-3 py-2.5 align-middle first:pl-4 last:pr-4', className)} {...p} />
);
