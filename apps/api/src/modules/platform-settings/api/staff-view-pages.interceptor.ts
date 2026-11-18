import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { tap, type Observable } from 'rxjs';

import { ViewGrants } from '../application/view-grants.js';

/**
 * Notes a page read under a staff view once it has answered, and never a refused or missing one
 * (decision 807): `PolicyGuard` only marks the request, so an address with a made-up id, which
 * passes the guard and then 404s, can't fill the record the platform log shows.
 */
@Injectable()
export class StaffViewPages implements NestInterceptor {
  constructor(private readonly views: ViewGrants) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const grantId = this.views.grantFor(request);

    if (grantId === undefined) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(() => {
        this.views.noteViewed(grantId, request.originalUrl.split('?')[0] ?? '');
      }),
    );
  }
}
