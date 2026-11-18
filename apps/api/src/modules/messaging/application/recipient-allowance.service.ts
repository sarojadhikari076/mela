import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { RedisService } from '#core/redis/redis.service.js';
import { Clock } from '#core/time/clock.js';

import { LimitReachedError } from '../../platform-settings/index.js';
import { numberKey } from '../domain/number-key.js';

/** Texts one venue may send one number in a day: receipts, reminders and quotes together. */
export const TEXTS_TO_ONE_NUMBER_PER_DAY = 10;

const TWO_DAYS_SECONDS = 172_800;

/**
 * A venue's texts to one family, capped each day (decision 738), so no organisation can use Mela's
 * sender to flood a number however many texts its plan has left. Counted in Redis, keyed by a hash
 * of the number, by the day in Nepal.
 */
@Injectable()
export class RecipientAllowance {
  constructor(
    private readonly redis: RedisService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /** Takes one, or refuses with `LIMIT_REACHED` once the number has had today's. */
  async take(organizationId: string, phone: string): Promise<void> {
    const number = numberKey(this.env.get('TICKET_SIGNING_SECRET'), 'booking-texts', phone);
    const key = `sms:booking:${organizationId}:${number}:${dateInNepal(this.clock.now())}`;
    const answers = await this.redis.multi().incr(key).expire(key, TWO_DAYS_SECONDS, 'NX').exec();
    const used = Number(answers?.[0]?.[1] ?? 0);

    if (used > TEXTS_TO_ONE_NUMBER_PER_DAY) {
      throw new LimitReachedError({
        limit: 'textsToOneNumberPerDay',
        used: TEXTS_TO_ONE_NUMBER_PER_DAY,
        max: TEXTS_TO_ONE_NUMBER_PER_DAY,
      });
    }
  }
}
