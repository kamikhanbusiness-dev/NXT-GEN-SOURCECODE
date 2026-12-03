/**
 * Quote estimator → Preview: the real website wizard in a panel, running on the settings as they are
 * on this screen (saved or not). The website accepts them only from this portal's origin and sends
 * nothing from the preview. Changes appear as you type.
 */
import * as React from 'react';
import { Eye, Monitor, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { siteUrl } from '@/features/pages/api';

const PREVIEW_MESSAGE = 'nxtgen:estimator-preview';
const PREVIEW_READY = 'nxtgen:estimator-preview-ready';

export function EstimatorPreview({ data, dirty }: { data: unknown; dirty: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [device, setDevice] = React.useState<'desktop' | 'phone'>('desktop');
  const [ready, setReady] = React.useState(false);
  const frame = React.useRef<HTMLIFrameElement>(null);
  const src = siteUrl('/get-a-quote?preview=estimator');
  const siteOrigin = React.useMemo(() => {
    try {
      return new URL(src, window.location.href).origin;
    } catch {
      return null;
    }
  }, [src]);

  // The page says when it is listening; then (and on every edit) it gets the current settings.
  React.useEffect(() => {
    if (!open) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin === siteOrigin && (e.data as { type?: string } | null)?.type === PREVIEW_READY) setReady(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open, siteOrigin]);
  React.useEffect(() => {
    if (open && ready && siteOrigin)
      frame.current?.contentWindow?.postMessage({ type: PREVIEW_MESSAGE, data }, siteOrigin);
  }, [open, ready, data, siteOrigin]);

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setReady(false);
      }}
    >
      <Button variant="outline" onClick={() => setOpen(true)} disabled={!siteOrigin}>
        <Eye />
        Preview
      </Button>
      <SheetContent
        side="right"
        title="Preview the quote form"
        className="w-[min(1180px,96vw)] max-w-none gap-0 p-0"
        hideClose={false}
      >
        <div className="flex items-center gap-3 border-b px-4 py-3 pr-12">
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold">Preview</p>
            <p className="truncate text-xs text-muted-foreground">
              {dirty ? 'Showing your unsaved changes. Save to put them live.' : 'Showing the saved settings.'} Nothing
              is sent from the preview.
            </p>
          </div>
          <div className="flex rounded-lg border p-0.5" role="group" aria-label="Device">
            {(
              [
                ['desktop', Monitor, 'Desktop'],
                ['phone', Smartphone, 'Phone'],
              ] as const
            ).map(([k, Icon, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={device === k}
                onClick={() => setDevice(k)}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs',
                  device === k
                    ? 'bg-accent font-medium text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 justify-center overflow-auto bg-muted/40 p-4">
          <iframe
            ref={frame}
            title="Quote form preview"
            src={src}
            className={cn(
              'h-full rounded-lg border bg-white shadow-card transition-[width] duration-200',
              device === 'phone' ? 'w-[390px]' : 'w-full',
            )}
          />
        </div>
        {!ready && (
          <p className="border-t px-4 py-2 text-xs text-muted-foreground">
            Loading the website… If this stays here, the website needs NEXT_PUBLIC_ADMIN_URL set to this portal’s
            address.
          </p>
        )}
      </SheetContent>
    </Sheet>
  );
}
