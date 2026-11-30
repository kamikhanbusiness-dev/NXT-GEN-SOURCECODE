import { toast } from 'sonner';
import { ApiError } from '@/lib/api';

/** Shows API errors consistently (BUSINESS-RULES #16): message + request id for support. */
export function toastError(error: unknown, fallbackOrVars?: unknown) {
  // Usable directly as a TanStack `onError` (2nd arg = variables) or with a custom message.
  const fallback = typeof fallbackOrVars === 'string' ? fallbackOrVars : 'Could not save changes';
  if (error instanceof ApiError) {
    toast.error(error.code === 'VERSION_CONFLICT' ? 'Someone else changed this' : error.message || fallback, {
      description:
        error.code === 'VERSION_CONFLICT'
          ? 'Reload to see their changes, then try again.'
          : error.requestId
            ? `Ref: ${error.requestId}`
            : undefined,
    });
  } else toast.error(fallback);
}
