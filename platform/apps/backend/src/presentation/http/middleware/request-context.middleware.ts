import { randomUUID } from 'node:crypto';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { RequestContextStore } from '../../../shared/context/request-context';

const REQUEST_ID_RE = /^[A-Za-z0-9._-]{8,64}$/;

/** Opens the AsyncLocalStorage context for the whole request and echoes X-Request-Id. */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header('x-request-id');
    const requestId = incoming && REQUEST_ID_RE.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', requestId);
    RequestContextStore.run({ requestId, ip: req.ip, userAgent: req.header('user-agent') ?? undefined }, () => next());
  }
}
