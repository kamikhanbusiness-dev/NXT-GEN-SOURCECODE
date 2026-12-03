/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 */
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex h-5 items-center gap-1 rounded-full border px-2 text-[11px] font-medium whitespace-nowrap transition-colors [&_svg]:size-3',
  {
    variants: {
      tone: {
        neutral: 'border-border bg-muted text-muted-foreground',
        info: 'border-info/15 bg-info/8 text-info',
        success: 'border-success/15 bg-success/8 text-success',
        warning: 'border-warning/20 bg-warning/8 text-warning',
        danger: 'border-destructive/15 bg-destructive/8 text-destructive',
        outline: 'bg-card text-foreground',
      },
      /** Leading status dot in the badge's colour */
      dot: { true: "before:size-1.5 before:rounded-full before:bg-current before:content-['']", false: '' },
    },
    defaultVariants: { tone: 'neutral', dot: false },
  },
);

export const Badge = ({
  className,
  tone,
  dot,
  ...p
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) => (
  <span className={cn(badgeVariants({ tone, dot }), className)} {...p} />
);
