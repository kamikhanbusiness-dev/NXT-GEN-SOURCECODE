/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 */
import * as React from 'react';
import { DropdownMenu as DM } from 'radix-ui';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------- Dropdown
export const DropdownMenu = DM.Root;

export const DropdownMenuTrigger = DM.Trigger;

export function DropdownMenuContent({ className, ...p }: React.ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content
        sideOffset={6}
        className={cn(
          'z-50 min-w-48 animate-pop rounded-xl border bg-popover p-1 text-popover-foreground shadow-pop',
          className,
        )}
        {...p}
      />
    </DM.Portal>
  );
}

export const DropdownMenuItem = ({ className, ...p }: React.ComponentProps<typeof DM.Item>) => (
  <DM.Item
    className={cn(
      'flex cursor-default select-none items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-accent data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:text-muted-foreground',
      className,
    )}
    {...p}
  />
);

export const DropdownMenuCheckboxItem = ({
  className,
  children,
  ...p
}: React.ComponentProps<typeof DM.CheckboxItem>) => (
  <DM.CheckboxItem
    className={cn(
      'relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-7 pr-2 text-sm outline-none data-[highlighted]:bg-accent',
      className,
    )}
    {...p}
  >
    <span className="absolute left-2 flex size-3.5 items-center justify-center">
      <DM.ItemIndicator>
        <Check className="size-4" />
      </DM.ItemIndicator>
    </span>
    {children}
  </DM.CheckboxItem>
);

export const DropdownMenuLabel = ({ className, ...p }: React.ComponentProps<typeof DM.Label>) => (
  <DM.Label className={cn('px-2 py-1.5 text-xs font-semibold text-muted-foreground', className)} {...p} />
);

export const DropdownMenuSeparator = () => <DM.Separator className="-mx-1 my-1 h-px bg-border" />;
