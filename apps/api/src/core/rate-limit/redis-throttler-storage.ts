import { Injectable, Logger } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';

import { RedisService } from '../redis/redis.service.js';

const KEY_PREFIX = 'rate-limit:api:';
const MS_PER_SECOND = 1_000;

type Hit = Awaited<ReturnType<ThrottlerStorage['increment']>>;

const NOT_LIMITED: Hit = { totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 };

const toSeconds = (ms: number) => Math.max(Math.ceil(ms / MS_PER_SECOND), 0);

/**
 * Redis, so limits hold across API replicas. The count and its expiry run as one transaction, so a
 * crash can't leave a key that never expires.
 */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(RedisThrottlerStorage.name);

  constructor(private readonly redis: RedisService) {}

  /** Fails open: a Redis outage shouldn't also stop every buyer in the middle of an on-sale. */
  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<Hit> {
    try {
      return await this.count(`${KEY_PREFIX}${throttlerName}:${key}`, ttl, limit, blockDuration);
    } catch (error) {
      this.logger.warn({ err: error }, 'Rate limiting is unavailable');

      return NOT_LIMITED;
    }
  }

  private async count(key: string, ttl: number, limit: number, blockDuration: number) {
    const blockKey = `${key}:blocked`;
    const results = await this.redis
      .multi()
      .incr(key)
      .pexpire(key, ttl, 'NX')
      .pttl(key)
      .pttl(blockKey)
      .exec();

    if (!results || results.some(([error]) => error)) {
      throw new Error('The rate limit transaction failed');
    }

    const totalHits = results[0]?.[1] as number;
    const timeToExpire = results[2]?.[1] as number;
    let blockedFor = results[3]?.[1] as number;

    if (totalHits > limit && blockedFor <= 0) {
      await this.redis.set(blockKey, '1', 'PX', blockDuration, 'NX');
      blockedFor = blockDuration;
    }

    return {
      totalHits,
      timeToExpire: toSeconds(timeToExpire),
      isBlocked: blockedFor > 0,
      timeToBlockExpire: toSeconds(blockedFor),
    };
  }
}
