import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = error instanceof ApiError ? error : null;
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <AlertTriangle className="size-6 text-destructive" aria-hidden />
      <p className="font-medium">{e?.code === 'NETWORK' ? 'You appear to be offline' : 'Something went wrong'}</p>
      <p className="max-w-md text-sm text-muted-foreground">{e?.message ?? (error as Error)?.message}</p>
      {e?.requestId && <p className="font-mono text-xs text-muted-foreground">Ref: {e.requestId}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-2">
          <RefreshCw />
          Try again
        </Button>
      )}
    </div>
  );
}
