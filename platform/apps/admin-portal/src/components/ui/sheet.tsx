/** shadcn/ui Sheet: a Radix Dialog that slides in from an edge (mobile navigation, side panels). */
import * as React from 'react';
import { Dialog as D } from 'radix-ui';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Sheet = D.Root;
export const SheetTrigger = D.Trigger;
export const SheetClose = D.Close;

const SIDES = {
  left: 'inset-y-0 left-0 h-full w-[min(20rem,86vw)] border-r animate-sheet-left-in data-[state=closed]:animate-sheet-left-out',
  right:
    'inset-y-0 right-0 h-full w-[min(26rem,92vw)] border-l animate-sheet-right-in data-[state=closed]:animate-sheet-right-out',
  bottom:
    'inset-x-0 bottom-0 max-h-[90dvh] rounded-t-2xl border-t animate-sheet-up-in data-[state=closed]:animate-sheet-up-out',
};

export function SheetContent({
  side = 'right',
  title,
  description,
  hideClose,
  className,
  children,
  ...p
}: React.ComponentProps<typeof D.Content> & {
  side?: keyof typeof SIDES;
  title: string;
  description?: string;
  hideClose?: boolean;
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 animate-in bg-overlay backdrop-blur-[2px] data-[state=closed]:animate-out" />
      <D.Content
        className={cn('fixed z-50 flex flex-col bg-popover shadow-pop outline-none', SIDES[side], className)}
        {...p}
      >
        <D.Title className="sr-only">{title}</D.Title>
        <D.Description className="sr-only">{description ?? title}</D.Description>
        {children}
        {!hideClose && (
          <D.Close
            className="absolute right-3 top-3 grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </D.Close>
        )}
      </D.Content>
    </D.Portal>
  );
}
