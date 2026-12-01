import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import type { CursorPage, Page } from '@nxtgen/shared-types';
import { AppError } from '../errors/app-error';

export class PageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 20;

  /** Free-text search */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  /** Column to sort by; each endpoint whitelists its own columns. */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  sort?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  dir: 'asc' | 'desc' = 'asc';
}

export class CursorQueryDto {
  /** Opaque cursor returned as `nextCursor` by the previous page. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 25;
}

export function toPage<T>(items: T[], total: number, page: number, pageSize: number): Page<T> {
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Returns the whitelisted column for `sort`, or the default. Prevents ORDER BY injection. */
export function safeSort<T extends string>(requested: string | undefined, allowed: readonly T[], fallback: T): T {
  if (!requested) return fallback;
  if (!(allowed as readonly string[]).includes(requested)) {
    throw new AppError('VALIDATION_FAILED', `Cannot sort by "${requested}"`, { allowed });
  }
  return requested as T;
}

// Keyset cursor: base64url(JSON [sortValueISO, id])
export interface Cursor {
  at: string;
  id: string;
}
export const encodeCursor = (c: Cursor): string => Buffer.from(JSON.stringify([c.at, c.id])).toString('base64url');
export function decodeCursor(raw?: string): Cursor | undefined {
  if (!raw) return undefined;
  try {
    const [at, id] = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as [string, string];
    if (typeof at !== 'string' || typeof id !== 'string' || Number.isNaN(Date.parse(at))) throw new Error();
    return { at, id };
  } catch {
    throw new AppError('VALIDATION_FAILED', 'Invalid cursor');
  }
}
export function toCursorPage<T>(rows: T[], limit: number, cursorOf: (row: T) => Cursor): CursorPage<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items.at(-1);
  return { items, nextCursor: hasMore && last ? encodeCursor(cursorOf(last)) : null };
}
