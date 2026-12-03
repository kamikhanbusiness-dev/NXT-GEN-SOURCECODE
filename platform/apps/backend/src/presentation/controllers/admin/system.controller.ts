import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CONTENT_PORTS } from '../../../application/ports/content-port.tokens';
import { type DashboardReader } from '../../../application/ports/dashboard-reader.port';
import { currentActor } from '../../../application/shared/current-actor';
import { unwrap } from '../../../application/shared/optimistic-lock';
import { PORTS } from '../../../application/ports/port.tokens';
import { type Clock } from '../../../application/ports/clock.port';
import { Database } from '../../../infrastructure/persistence/database/database';
import { versionedUpdate } from '../../../infrastructure/persistence/repositories/repository.helpers';
import { rowToCamel } from '../../../infrastructure/persistence/repositories/row-mapping';
import { ENV, type Env } from '../../../shared/config/env';
import { AppError } from '../../../shared/errors/app-error';
import { decodeCursor, toCursorPage } from '../../../shared/pagination/pagination';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { UpdateAdminUserDto, InviteAdminDto, AuditQueryDto } from '../../../application/system/system.dto';

/** Thin read/admin endpoints that are pure data access: kept in presentation on purpose. */
@ApiTags('admin: system')
@AdminApi()
@Controller('admin/v1')
export class AdminSystemController {
  constructor(
    private readonly database: Database,
    @Inject(CONTENT_PORTS.dashboard) private readonly dashboard: DashboardReader,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get('me')
  @Roles('worker')
  @ApiOperation({ summary: 'Current user (role drives UI visibility; workers only see their visits)' })
  me() {
    return currentActor();
  }

  @Get('dashboard')
  metrics() {
    return this.dashboard.metrics(this.clock.now());
  }

  @Get('users')
  async users() {
    const rows = await this.database.db
      .selectFrom('admin_users')
      .select([
        'id',
        'email',
        'full_name',
        'avatar_url',
        'role_key',
        'is_active',
        'last_login_at',
        'created_at',
        'version',
      ])
      .where('deleted_at', 'is', null)
      .orderBy('full_name')
      .execute();
    return rows.map(rowToCamel);
  }

  @Patch('users/:id')
  @Roles('super_admin')
  async updateUser(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateAdminUserDto) {
    if (id === currentActor().id && (dto.role || dto.isActive === false)) {
      throw new AppError('FORBIDDEN', 'You cannot change your own role or deactivate yourself');
    }
    // Someone who can no longer take visits must not be left holding scheduled ones.
    const losesVisits =
      dto.isActive === false || (dto.role !== undefined && !['worker', 'admin', 'super_admin'].includes(dto.role));
    if (losesVisits) {
      const open = await this.database.db
        .selectFrom('scheduled_visits')
        .select(['id', 'reference', 'due_date'])
        .where('assigned_to', '=', id)
        .where('status', '=', 'scheduled')
        .orderBy('due_date')
        .execute();
      if (open.length)
        throw new AppError(
          'INVALID_TRANSITION',
          `They have ${open.length} scheduled visit(s) (${open
            .slice(0, 5)
            .map((v) => v.reference)
            .join(', ')}). Reassign them in Visits first.`,
          { visits: open.map((v) => ({ id: v.id, reference: v.reference, dueDate: v.due_date })) },
        );
    }
    const r = await versionedUpdate(
      this.database.db,
      'admin_users',
      id,
      dto.version,
      { role_key: dto.role, is_active: dto.isActive, full_name: dto.fullName },
      rowToCamel,
    );
    return unwrap(r, 'User', id);
  }

  /** Sends a Supabase invite email and pre-creates the admin profile with the chosen role. */
  @Post('users/invite')
  @Roles('super_admin')
  async invite(@Body() dto: InviteAdminDto) {
    const key = this.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!this.env.SUPABASE_URL || !key)
      throw new AppError('INTERNAL', 'Invites need SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
    const res = await fetch(`${this.env.SUPABASE_URL}/auth/v1/invite`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: dto.email,
        data: { full_name: dto.fullName },
        redirect_to: `${this.env.ADMIN_PORTAL_URL}/auth/accept`,
      }),
    });
    if (!res.ok)
      throw new AppError(
        res.status === 422 ? 'DUPLICATE' : 'INTERNAL',
        `Invite failed: ${(await res.text()).slice(0, 200)}`,
      );
    const user = (await res.json()) as { id: string };
    const row = await this.database.db
      .insertInto('admin_users')
      .values({ id: user.id, email: dto.email, full_name: dto.fullName, role_key: dto.role })
      .returningAll()
      .executeTakeFirstOrThrow();
    return rowToCamel(row);
  }

  @Get('audit-logs')
  @Roles('admin')
  async audit(@Query() q: AuditQueryDto) {
    let query = this.database.db.selectFrom('audit_logs').selectAll();
    if (q.table) query = query.where('table_name', '=', q.table);
    if (q.recordId) query = query.where('record_id', '=', q.recordId);
    const cursor = decodeCursor(q.cursor);
    if (cursor) {
      query = query.where((eb) =>
        eb.or([
          eb('occurred_at', '<', new Date(cursor.at)),
          eb.and([eb('occurred_at', '=', new Date(cursor.at)), eb('id', '<', Number(cursor.id))]),
        ]),
      );
    }
    const rows = await query
      .orderBy('occurred_at', 'desc')
      .orderBy('id', 'desc')
      .limit(q.limit + 1)
      .execute();
    return toCursorPage(rows.map(rowToCamel), q.limit, (r) => ({
      at: (r.occurredAt as Date).toISOString(),
      id: String(r.id),
    }));
  }
}
