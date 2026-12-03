import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = error instanceof ApiError ? error : null;
  const offline = e?.code === 'NETWORK';
  const Icon = offline ? WifiOff : AlertTriangle;
  return (
    <div role="alert" className="flex animate-fade-up flex-col items-center gap-1.5 px-6 py-12 text-center">
      <div className="mb-2 grid size-11 place-items-center rounded-xl border border-destructive/15 bg-destructive/8">
        <Icon className="size-5 text-destructive" aria-hidden />
      </div>
      <p className="text-[13.5px] font-medium">{offline ? 'You appear to be offline' : 'Something went wrong'}</p>
      <p className="max-w-md text-[12.5px] text-muted-foreground">{e?.message ?? (error as Error)?.message}</p>
      {e?.requestId && <p className="font-mono text-[11px] text-muted-foreground">Ref: {e.requestId}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-3">
          <RefreshCw />
          Try again
        </Button>
      )}
    </div>
  );
}
