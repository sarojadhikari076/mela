import { Controller, type MessageEvent, Sse } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Observable } from 'rxjs';

import { RequireAbility } from '../authorization/policy.js';
import { LIVE_LIMIT } from '../rate-limit/rate-limit.module.js';
import { TenantContext } from '../tenancy/tenant-context.js';

import { LiveHub } from './live-hub.js';
import { liveStream } from './live-stream.js';

/**
 * Server-Sent Events, because signals only go one way, they pass through proxies as plain HTTP,
 * and the browser reconnects by itself. See doc 08.
 */
@ApiTags('Live')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@Throttle(LIVE_LIMIT)
@Controller('organizations/:orgId/live')
export class LiveController {
  constructor(
    private readonly hub: LiveHub,
    private readonly tenant: TenantContext,
  ) {}

  /** Any member, with each signal filtered by `LIVE_TOPIC_ABILITY` and their events. */
  @Sse()
  @RequireAbility('read', 'LiveFeed')
  @ApiProduces('text/event-stream')
  stream(): Observable<MessageEvent> {
    // Read now, because the request's context is gone once the stream is running.
    const organizationId = this.tenant.organizationId;
    const { userId, role } = this.tenant.member;
    const eventScope = this.tenant.eventScope;

    let close = () => {};
    // Claimed here, not on subscribe, so a refusal is a plain 429 or 503 before the stream opens.
    const release = this.hub.claimStream(userId, () => {
      close();
    });

    return new Observable<MessageEvent>((subscriber) => {
      close = () => {
        subscriber.complete();
      };
      const subscription = liveStream({ role, eventScope }, (listener) =>
        this.hub.listen(organizationId, listener),
      ).subscribe(subscriber);

      return () => {
        subscription.unsubscribe();
        release();
      };
    });
  }
}
