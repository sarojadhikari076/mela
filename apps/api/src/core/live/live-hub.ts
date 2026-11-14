import { liveSignalSchema, type LiveSignal } from '@mela/contracts';
import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { DomainError } from '../errors/domain-error.js';
import { RedisService } from '../redis/redis.service.js';

import { liveChannel } from './live.publisher.js';

/** Null means signals may have been missed, so every screen should catch up. */
export type LiveListener = (signals: readonly LiveSignal[] | null) => void;

/** One browser holds one stream, so this only stops a runaway client. */
const MAX_STREAMS_PER_USER = 10;

class TooManyLiveStreamsError extends DomainError {
  readonly code = 'TOO_MANY_LIVE_STREAMS';
  readonly status = 429;
  readonly title = 'Too many live connections';
}

/** The process is stopping. The browser asks again, and reaches the one that replaces it. */
class LiveRestartingError extends DomainError {
  readonly code = 'LIVE_RESTARTING';
  readonly status = 503;
  readonly title = 'Live updates are restarting';
}

const batchSchema = liveSignalSchema.array();

/**
 * Each HTTP process holds one Redis subscriber, and subscribes to an organisation's channel
 * only while someone in it is watching. Streams are counted per user, and closed on shutdown so
 * the server can stop. After that, a new one is refused, because the browser reconnects seconds
 * after its stream ends, often on the connection it already had to this process, and nothing would
 * end a stream opened then (decision 460).
 */
@Injectable()
export class LiveHub implements OnModuleDestroy {
  private readonly logger = new Logger(LiveHub.name);
  private readonly subscriber: Redis;
  private readonly listeners = new Map<string, Set<LiveListener>>();
  private readonly streamsPerUser = new Map<string, number>();
  private readonly closers = new Set<() => void>();
  private hasConnected = false;
  private isStopping = false;

  constructor(redis: RedisService) {
    // A subscribed connection can't run other commands, so it's a second one.
    this.subscriber = redis.duplicate();
    this.subscriber.on('message', (channel: string, message: string) => {
      this.deliver(channel, message);
    });
    // ioredis resubscribes after a reconnect, but only to channels Redis said yes to: one whose
    // subscribe failed, as one does while Redis is away, is asked for again here, or that
    // organisation's screens would hear nothing from this process until everyone left. Anything
    // published in between is gone, so every screen catches up.
    this.subscriber.on('ready', () => {
      if (this.hasConnected) {
        this.resubscribe();
        this.broadcast(null);
      }

      this.hasConnected = true;
    });
    this.subscriber.on('error', (error: unknown) => {
      this.logger.warn({ err: error }, 'Live subscriber error');
    });
  }

  /** Returns the way to stop listening. */
  listen(organizationId: string, listener: LiveListener): () => void {
    const channel = liveChannel(organizationId);
    let listeners = this.listeners.get(channel);

    if (!listeners) {
      listeners = new Set();
      this.listeners.set(channel, listeners);
      this.subscriber.subscribe(channel).catch((error: unknown) => {
        this.logger.warn({ err: error, organizationId }, 'Live subscribe failed');
      });
    }

    listeners.add(listener);

    return () => {
      listeners.delete(listener);

      if (listeners.size === 0 && this.listeners.get(channel) === listeners) {
        this.listeners.delete(channel);
        this.subscriber.unsubscribe(channel).catch(() => undefined);
      }
    };
  }

  /** Subscribing twice to a channel changes nothing, so every one being watched is asked for. */
  private resubscribe(): void {
    const channels = [...this.listeners.keys()];

    if (channels.length > 0) {
      this.subscriber.subscribe(...channels).catch((error: unknown) => {
        this.logger.warn({ err: error }, 'Live resubscribe failed');
      });
    }
  }

  /** Throws once a user holds too many streams. The returned function gives the place back. */
  claimStream(userId: string, close: () => void): () => void {
    if (this.isStopping) {
      throw new LiveRestartingError();
    }

    const count = this.streamsPerUser.get(userId) ?? 0;

    if (count >= MAX_STREAMS_PER_USER) {
      throw new TooManyLiveStreamsError();
    }

    this.streamsPerUser.set(userId, count + 1);
    this.closers.add(close);

    let released = false;

    return () => {
      if (released) {
        return;
      }

      released = true;
      this.closers.delete(close);
      const remaining = (this.streamsPerUser.get(userId) ?? 1) - 1;

      if (remaining > 0) {
        this.streamsPerUser.set(userId, remaining);
      } else {
        this.streamsPerUser.delete(userId);
      }
    };
  }

  onModuleDestroy(): void {
    this.isStopping = true;

    for (const close of [...this.closers]) {
      close();
    }

    this.subscriber.disconnect();
  }

  private deliver(channel: string, message: string): void {
    const listeners = this.listeners.get(channel);

    if (!listeners) {
      return;
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(message);
    } catch {
      parsed = undefined;
    }

    const batch = batchSchema.safeParse(parsed);

    if (!batch.success) {
      this.logger.warn({ channel }, 'Live signal ignored, because it was malformed');
      return;
    }

    for (const listener of listeners) {
      listener(batch.data);
    }
  }

  private broadcast(signals: readonly LiveSignal[] | null): void {
    for (const listeners of this.listeners.values()) {
      for (const listener of listeners) {
        listener(signals);
      }
    }
  }
}
