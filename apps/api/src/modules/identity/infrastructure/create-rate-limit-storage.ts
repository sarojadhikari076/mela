import type { RedisService } from '../../../core/redis/redis.service.js';

const KEY_PREFIX = 'rate-limit:auth:';

/**
 * Redis storage for Better Auth's rate limiter, so limits hold across API replicas. The count,
 * the expiry and the time left run as one transaction: a crash can't leave a key that never
 * expires, and parallel requests can't all pass the check.
 */
export function createRateLimitStorage(redis: RedisService) {
  return {
    async consume(key: string, { window, max }: { window: number; max: number }) {
      const redisKey = `${KEY_PREFIX}${key}`;
      const results = await redis
        .multi()
        .incr(redisKey)
        .expire(redisKey, window, 'NX')
        .ttl(redisKey)
        .exec();

      if (!results || results.some(([error]) => error)) {
        throw new Error('The rate limit transaction failed');
      }

      const count = results[0]?.[1] as number;
      const secondsLeft = results[2]?.[1] as number;

      return count <= max
        ? { allowed: true, retryAfter: null }
        : { allowed: false, retryAfter: secondsLeft };
    },
  };
}
