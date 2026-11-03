import { Injectable, Logger } from '@nestjs/common';
import type { LiveSignal } from '@ticketpulse/contracts';

import { RedisService } from '../redis/redis.service.js';

/** One channel per organisation, so an API process only hears the tenants someone is watching. */
export function liveChannel(organizationId: string): string {
  return `live:org:${organizationId}`;
}

/**
 * Tells open dashboards that something changed. Call it after the transaction commits, never
 * inside it, or a screen could ask again before the change is there to read.
 */
@Injectable()
export class LivePublisher {
  private readonly logger = new Logger(LivePublisher.name);

  constructor(private readonly redis: RedisService) {}

  /**
   * Never throws and never waits. A lost signal only leaves a screen behind until its next
   * refresh, which mustn't fail a sale or a scan that has already committed.
   */
  publish(organizationId: string, ...signals: LiveSignal[]): void {
    if (signals.length === 0) {
      return;
    }

    this.redis
      .publish(liveChannel(organizationId), JSON.stringify(signals))
      .catch((error: unknown) => {
        this.logger.warn({ err: error, organizationId }, 'Live signal not published');
      });
  }
}
