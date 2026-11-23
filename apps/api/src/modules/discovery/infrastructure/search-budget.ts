import { Injectable } from '@nestjs/common';

import { RedisService } from '#core/redis/redis.service.js';
import { Clock } from '#core/time/clock.js';

/**
 * How many text searches the cache doesn't already hold the whole platform answers in a second
 * (decision 1062). Public search can't be counted per caller: the storefront's server asks for
 * every visitor at once, and Mela's buyers in Nepal share their carrier's few addresses. So it is
 * counted for everyone, and one caller sending a stream of different words slows only search.
 */
export const SEARCHES_PER_SECOND = 25;

@Injectable()
export class SearchBudget {
  constructor(
    private readonly redis: RedisService,
    private readonly clock: Clock,
  ) {}

  /** Whether another search fits this second. Redis being away lets it through. */
  async take(): Promise<boolean> {
    const key = `discovery:searches:${String(Math.floor(this.clock.now().getTime() / 1_000))}`;

    try {
      const used = await this.redis.incr(key);

      if (used === 1) {
        await this.redis.expire(key, 2);
      }

      return used <= SEARCHES_PER_SECOND;
    } catch {
      return true;
    }
  }
}
