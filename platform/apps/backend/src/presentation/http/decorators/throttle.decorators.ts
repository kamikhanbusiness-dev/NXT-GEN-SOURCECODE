import { Throttle } from '@nestjs/throttler';

/** 5 submissions per IP per 10 minutes on every public write (BUSINESS-RULES #12). */
export const SubmitThrottle = () => Throttle({ default: { limit: 5, ttl: 600_000 } });
