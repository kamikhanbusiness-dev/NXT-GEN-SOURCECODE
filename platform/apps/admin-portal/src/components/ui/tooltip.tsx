/** shadcn/ui Tooltip on Radix. Wrap the app once in <TooltipProvider>. */
import * as React from 'react';
import { Tooltip as TT } from 'radix-ui';
import { cn } from '@/lib/utils';

export const TooltipProvider = ({ delayDuration = 250, ...p }: React.ComponentProps<typeof TT.Provider>) => (
  <TT.Provider delayDuration={delayDuration} skipDelayDuration={150} {...p} />
);
export const Tooltip = TT.Root;
export const TooltipTrigger = TT.Trigger;

export function TooltipContent({ className, sideOffset = 6, children, ...p }: React.ComponentProps<typeof TT.Content>) {
  return (
    <TT.Portal>
      <TT.Content
        sideOffset={sideOffset}
        className={cn(
          'z-[70] animate-pop rounded-md bg-foreground px-2 py-1 text-[11.5px] font-medium text-background shadow-pop data-[state=closed]:animate-pop-out',
          className,
        )}
        {...p}
      >
        {children}
      </TT.Content>
    </TT.Portal>
  );
}

/** Convenience: <Hint label="…"><Button/></Hint>. Renders the child unchanged when label is empty. */
export function Hint({
  label,
  side,
  children,
}: {
  label?: React.ReactNode;
  side?: React.ComponentProps<typeof TT.Content>['side'];
  children: React.ReactElement;
}) {
  if (!label) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}
