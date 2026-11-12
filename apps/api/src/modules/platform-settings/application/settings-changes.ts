import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { z } from 'zod';

import { RedisService } from '#core/redis/redis.service.js';

const CHANNEL = 'platform:settings-changed';

/** What changed: the platform's settings, or one organisation's terms. */
const changeSchema = z.discriminatedUnion('scope', [
  z.object({ scope: z.literal('platform') }),
  z.object({ scope: z.literal('organization'), organizationId: z.uuid() }),
]);

export type SettingsChange = z.infer<typeof changeSchema>;

type Listener = (change: SettingsChange | null) => void;

/**
 * Tells every API and worker process that a setting or an organisation's terms changed, so each
 * drops what it cached (decision 490). Null means messages may have been missed, after Redis
 * reconnected, so a listener should forget everything. A lost message costs at most the caches'
 * time to live, which is why that is short.
 */
@Injectable()
export class SettingsChanges implements OnModuleDestroy {
  private readonly logger = new Logger(SettingsChanges.name);
  private readonly subscriber: Redis;
  private readonly listeners = new Set<Listener>();
  private hasConnected = false;

  constructor(private readonly redis: RedisService) {
    // A subscribed connection can't run other commands, so it's a second one.
    this.subscriber = redis.duplicate();
    this.subscriber.on('message', (_channel: string, message: string) => {
      this.deliver(message);
    });
    this.subscriber.on('ready', () => {
      if (this.hasConnected) {
        this.notify(null);
      }

      this.hasConnected = true;
    });
    this.subscriber.on('error', (error: unknown) => {
      this.logger.warn({ err: error }, 'Settings subscriber error');
    });
    this.subscriber.subscribe(CHANNEL).catch((error: unknown) => {
      this.logger.warn({ err: error }, 'Settings subscribe failed');
    });
  }

  listen(listener: Listener): void {
    this.listeners.add(listener);
  }

  /**
   * Call after the change commits. This process forgets at once, without waiting for Redis, so the
   * staff member who made the change reads it back; the others hear it over the channel.
   */
  publish(change: SettingsChange): void {
    this.notify(change);
    this.redis.publish(CHANNEL, JSON.stringify(change)).catch((error: unknown) => {
      this.logger.warn({ err: error }, 'Settings change not published');
    });
  }

  onModuleDestroy(): void {
    this.subscriber.disconnect();
  }

  private deliver(message: string): void {
    let parsed: unknown;

    try {
      parsed = JSON.parse(message);
    } catch {
      parsed = undefined;
    }

    const change = changeSchema.safeParse(parsed);

    this.notify(change.success ? change.data : null);
  }

  private notify(change: SettingsChange | null): void {
    for (const listener of this.listeners) {
      listener(change);
    }
  }
}
