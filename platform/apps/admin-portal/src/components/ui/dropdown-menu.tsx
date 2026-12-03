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

export const DropdownMenuGroup = DM.Group;

export function DropdownMenuContent({ className, ...p }: React.ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content
        sideOffset={6}
        collisionPadding={8}
        className={cn(
          'z-50 min-w-48 origin-[var(--radix-dropdown-menu-content-transform-origin)] animate-pop rounded-xl border bg-popover p-1 text-popover-foreground shadow-pop data-[state=closed]:animate-pop-out',
          className,
        )}
        {...p}
      />
    </DM.Portal>
  );
}

export const DropdownMenuItem = ({
  className,
  variant,
  ...p
}: React.ComponentProps<typeof DM.Item> & { variant?: 'destructive' }) => (
  <DM.Item
    className={cn(
      'flex cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-[12.5px] outline-none transition-colors data-[highlighted]:bg-accent data-[disabled]:opacity-50 [&_svg]:size-3.5 [&_svg]:text-muted-foreground',
      variant === 'destructive' && 'text-destructive data-[highlighted]:bg-destructive/8 [&_svg]:text-destructive',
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
      'relative flex cursor-default select-none items-center rounded-md py-1.5 pl-7 pr-2 text-[12.5px] outline-none transition-colors data-[highlighted]:bg-accent',
      className,
    )}
    {...p}
  >
    <span className="absolute left-2 flex size-3.5 items-center justify-center">
      <DM.ItemIndicator>
        <Check className="size-3.5 text-primary" />
      </DM.ItemIndicator>
    </span>
    {children}
  </DM.CheckboxItem>
);

export const DropdownMenuLabel = ({ className, ...p }: React.ComponentProps<typeof DM.Label>) => (
  <DM.Label className={cn('px-2 py-1.5 text-[11px] font-medium text-muted-foreground', className)} {...p} />
);

export const DropdownMenuSeparator = () => <DM.Separator className="-mx-1 my-1 h-px bg-border" />;

export const DropdownMenuShortcut = ({ className, ...p }: React.HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn('ml-auto text-[11px] tracking-widest text-muted-foreground', className)} {...p} />
);
