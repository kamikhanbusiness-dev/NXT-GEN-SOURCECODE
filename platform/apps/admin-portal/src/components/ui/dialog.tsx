/**
 * shadcn/ui-style primitives (same API and class conventions as `npx shadcn add …`),
 * colocated to keep the scaffold compact. Built on the unified `radix-ui` package.
 *
 * Centred card on tablets and desktops; on phones it becomes a bottom sheet that slides up,
 * so long forms stay reachable with a thumb.
 */
import * as React from 'react';
import { Dialog as D } from 'radix-ui';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------- Dialog
export const Dialog = D.Root;

export const DialogTrigger = D.Trigger;

export const DialogClose = D.Close;

export const DialogOverlay = ({ className, ...p }: React.ComponentProps<typeof D.Overlay>) => (
  <D.Overlay
    className={cn(
      'fixed inset-0 z-50 animate-in bg-overlay backdrop-blur-[3px] data-[state=closed]:animate-out',
      className,
    )}
    {...p}
  />
);

/** Shared positioning + motion for every modal surface (dialogs, confirm, command palette). */
export const modalSurface =
  'fixed z-50 grid gap-4 overflow-y-auto border bg-popover text-popover-foreground shadow-pop outline-none ' +
  // phones: bottom sheet
  'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] animate-sheet-up-in data-[state=closed]:animate-sheet-up-out ' +
  // ≥ sm: centred card
  'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[88dvh] sm:w-[calc(100%-2rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6 sm:animate-pop sm:data-[state=closed]:animate-pop-out';

export function DialogContent({
  className,
  children,
  title,
  description,
  ...p
}: React.ComponentProps<typeof D.Content> & { title: string; description?: string }) {
  return (
    <D.Portal>
      <DialogOverlay />
      <D.Content className={cn(modalSurface, 'scrollbar-thin', className)} {...p}>
        {/* grab handle (phones) */}
        <span aria-hidden className="mx-auto -mt-2 mb-1 h-1 w-9 rounded-full bg-border sm:hidden" />
        <div className="space-y-1 pr-8">
          <D.Title className="font-display text-[15px] font-semibold tracking-[-0.01em]">{title}</D.Title>
          {description ? (
            <D.Description className="text-[12.5px] text-muted-foreground">{description}</D.Description>
          ) : (
            <D.Description className="sr-only">{title}</D.Description>
          )}
        </div>
        {children}
        <D.Close
          className="absolute right-3.5 top-3.5 grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:right-4 sm:top-4"
          aria-label="Close"
        >
          <X className="size-4" />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}

export const DialogFooter = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end', className)} {...p} />
);
