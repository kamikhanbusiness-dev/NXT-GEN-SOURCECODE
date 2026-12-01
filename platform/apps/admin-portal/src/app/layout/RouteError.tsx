import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { AlertTriangle, Compass, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Friendly replacement for React Router's developer error screen. */
export function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  // A new deployment renamed the lazy chunks this tab still points at: a reload fixes it.
  const staleBundle =
    error instanceof Error && /dynamically imported module|Importing a module script failed/i.test(error.message);
  const message =
    error instanceof Error ? error.message : isRouteErrorResponse(error) ? error.statusText : String(error);

  return (
    <div className="grid min-h-[60vh] place-items-center px-4 py-16">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 grid size-11 place-items-center rounded-xl border bg-card shadow-card">
          {notFound ? (
            <Compass className="size-5 text-muted-foreground" />
          ) : (
            <AlertTriangle className="size-5 text-destructive" />
          )}
        </div>
        <h1 className="text-lg font-semibold">
          {notFound ? 'Page not found' : staleBundle ? 'A new version is available' : 'This screen hit a problem'}
        </h1>
        <p className="mt-1.5 text-[13.5px] text-muted-foreground">
          {notFound
            ? 'The link may be old, or the item was deleted.'
            : staleBundle
              ? 'The admin portal was updated while this tab was open. Reload to continue.'
              : 'Your data is safe. Reload the page; if it happens again, send the details below to your developer.'}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          {!notFound && (
            <Button onClick={() => window.location.reload()}>
              <RefreshCw />
              Reload
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link to="/">Go to dashboard</Link>
          </Button>
        </div>
        {!notFound && !staleBundle && (
          <details className="mt-6 rounded-lg border bg-muted/40 p-3 text-left text-xs text-muted-foreground">
            <summary className="cursor-pointer font-medium">Technical details</summary>
            <pre className="mt-2 font-mono break-words whitespace-pre-wrap">{message}</pre>
          </details>
        )}
      </div>
    </div>
  );
}
