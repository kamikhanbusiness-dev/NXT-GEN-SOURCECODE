import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Database } from '../../infrastructure/persistence/database/database';
import { Public } from '../http/decorators/route.decorators';

@ApiTags('health')
@Public()
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(private readonly database: Database) {}

  /** Liveness: process is up. */
  @Get('health')
  health() {
    return { status: 'ok' };
  }

  /** Readiness: database reachable (load balancers route traffic only when ready). */
  @Get('ready')
  async ready() {
    try {
      await this.database.ping();
      return { status: 'ready', contentRevision: await this.database.contentRevision() };
    } catch {
      throw new ServiceUnavailableException('database unavailable');
    }
  }
}
