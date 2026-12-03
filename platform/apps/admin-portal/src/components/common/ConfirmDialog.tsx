import * as React from 'react';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { AlertTriangle, CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { modalSurface } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------- Confirm dialog (promise based)
interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
}

const ConfirmContext = React.createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<(ConfirmOptions & { resolve(v: boolean): void }) | null>(null);
  // `state` outlives `open` so the content stays on screen while the dialog animates out.
  const [open, setOpen] = React.useState(false);
  const confirm = React.useCallback(
    (o: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setState({ ...o, resolve });
        setOpen(true);
      }),
    [],
  );
  const close = (v: boolean) => {
    if (open) state?.resolve(v);
    setOpen(false);
  };
  const view = state;
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AlertDialog.Root open={open} onOpenChange={(o) => !o && close(false)}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 animate-in bg-overlay backdrop-blur-[3px] data-[state=closed]:animate-out" />
          <AlertDialog.Content className={cn(modalSurface, 'sm:max-w-md')}>
            <div className="flex gap-3.5">
              <span
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-full',
                  view?.destructive ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
                )}
                aria-hidden
              >
                {view?.destructive ? <AlertTriangle className="size-4" /> : <CircleHelp className="size-4" />}
              </span>
              <div className="min-w-0 space-y-1 pt-1">
                <AlertDialog.Title className="font-display text-[15px] font-semibold tracking-[-0.01em]">
                  {view?.title}
                </AlertDialog.Title>
                <AlertDialog.Description asChild>
                  <div className="text-[12.5px] text-muted-foreground">{view?.description}</div>
                </AlertDialog.Description>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Cancel asChild>
                <Button variant="outline">Cancel</Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <Button variant={view?.destructive ? 'destructive' : 'default'} onClick={() => close(true)}>
                  {view?.confirmLabel ?? 'Confirm'}
                </Button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => React.useContext(ConfirmContext);
