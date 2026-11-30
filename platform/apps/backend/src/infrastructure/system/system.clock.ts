import { Inject, Injectable } from '@nestjs/common';
import { formatInTimeZone } from './timezone';
import type { Clock } from '../../application/ports/clock.port';
import { ENV, type Env } from '../../shared/config/env';

@Injectable()
export class SystemClock implements Clock {
  constructor(@Inject(ENV) private readonly env: Env) {}
  now(): Date {
    return new Date();
  }
  today(): string {
    return formatInTimeZone(new Date(), this.env.BUSINESS_TIMEZONE);
  }
}
