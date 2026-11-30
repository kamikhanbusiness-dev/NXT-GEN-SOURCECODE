import { SetMetadata } from '@nestjs/common';
import type { DbMode } from '../../../shared/context/request-context';

export const DB_SESSION_MODE = 'nxtgen:db-session-mode';

/**
 * Overrides the Postgres session a route runs under. Used by signed draft previews: a public GET that
 * must read drafts (which the `anon` role cannot see), after the handler verified the preview token.
 */
export const DbSessionMode = (mode: DbMode) => SetMetadata(DB_SESSION_MODE, mode);
