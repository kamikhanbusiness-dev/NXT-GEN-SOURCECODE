import { Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { sql } from 'kysely';
import { currentActor } from '../../../application/shared/current-actor';
import { Database } from '../../../infrastructure/persistence/database/database';
import { AdminApi } from '../../http/decorators/route.decorators';

/** New users see the last week as unread instead of everything ever. */
const DEFAULT_LOOKBACK = "interval '7 days'";

export class NotificationsQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) @ApiPropertyOptional() limit?: number;
}

export class AdminNotificationDto {
  id!: string;
  @ApiProperty({
    enum: [
      'callback',
      'quote_request',
      'enquiry',
      'lead',
      'quotation',
      'booking',
      'booking_moved',
      'booking_cancelled',
      'review',
    ],
  })
  kind!: string;
  title!: string;
  body!: string;
  /** Admin portal path to open */
  link!: string;
  createdAt!: Date;
  unread!: boolean;
}

export class AdminNotificationsResponse {
  @ApiProperty({ type: [AdminNotificationDto] }) items!: AdminNotificationDto[];
  unread!: number;
  /** Everything newer than this is unread */
  seenAt!: Date;
}

/**
 * The admin portal's notification bell. Rows are created by a DB trigger on outbox_events
 * (migration 0009), so every lead, call-back, quotation, booking and review is covered.
 */
@ApiTags('admin: notifications')
@AdminApi()
@Controller('admin/v1/notifications')
export class AdminNotificationsController {
  constructor(private readonly database: Database) {}

  private async seenAt(): Promise<Date> {
    const me = currentActor().id;
    const r = await sql<{ seen_at: Date }>`
      select coalesce((select seen_at from admin_notification_state where user_id = ${me}), now() - ${sql.raw(DEFAULT_LOOKBACK)}) as seen_at`.execute(
      this.database.db,
    );
    return r.rows[0]!.seen_at;
  }

  @Get()
  @ApiOperation({ summary: 'Latest notifications and the unread count for the signed-in admin' })
  @ApiOkResponse({ type: AdminNotificationsResponse })
  async list(@Query() q: NotificationsQueryDto): Promise<AdminNotificationsResponse> {
    const seenAt = await this.seenAt();
    const [rows, count] = await Promise.all([
      this.database.db
        .selectFrom('admin_notifications')
        .select(['id', 'kind', 'title', 'body', 'link', 'created_at'])
        .orderBy('created_at', 'desc')
        .orderBy('id', 'desc')
        .limit(q.limit ?? 20)
        .execute(),
      this.database.db
        .selectFrom('admin_notifications')
        .select((eb) => eb.fn.countAll<string>().as('n'))
        .where('created_at', '>', seenAt)
        .executeTakeFirst(),
    ]);
    return {
      items: rows.map((r) => ({
        id: String(r.id),
        kind: r.kind,
        title: r.title,
        body: r.body,
        link: r.link,
        createdAt: r.created_at,
        unread: new Date(r.created_at) > new Date(seenAt),
      })),
      unread: Number(count?.n ?? 0),
      seenAt,
    };
  }

  @Post('seen')
  @HttpCode(200)
  @ApiOperation({ summary: 'Mark everything up to now as read' })
  async markSeen(): Promise<{ seenAt: Date }> {
    const me = currentActor().id;
    const r = await sql<{ seen_at: Date }>`
      insert into admin_notification_state (user_id, seen_at, updated_at) values (${me}, now(), now())
      on conflict (user_id) do update set seen_at = excluded.seen_at, updated_at = excluded.updated_at
      returning seen_at`.execute(this.database.db);
    return { seenAt: r.rows[0]!.seen_at };
  }
}
