import { createHmac } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { RedisService } from '#core/redis/redis.service.js';
import { Clock } from '#core/time/clock.js';

/** Codes one number may be sent in an hour, across every checkout (doc 07, "Tickets by phone"). */
const CODES_PER_NUMBER_PER_HOUR = 5;

const HOUR_SECONDS = 3_600;
const TWO_DAYS_SECONDS = 172_800;

export type CodeAllowanceAnswer = 'ALLOWED' | 'NUMBER_LIMIT' | 'DAILY_LIMIT';

/**
 * Whether one more code may be texted: five an hour to one number, and Mela's daily ceiling across
 * every number, so nobody can run up the bill by asking for codes (decision 448). Counted in
 * Redis, where a key ages out by itself, and keyed by a hash so Redis never holds a number.
 */
@Injectable()
export class CodeAllowance {
  private readonly logger = new Logger(CodeAllowance.name);

  constructor(
    private readonly redis: RedisService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  async take(phone: string): Promise<CodeAllowanceAnswer> {
    const numberKey = `sms:codes:number:${this.hash(phone)}`;
    const dayKey = `sms:codes:day:${this.clock.now().toISOString().slice(0, 10)}`;
    const limit = this.env.get('SMS_DAILY_LIMIT');
    const answers = await this.redis
      .multi()
      .incr(numberKey)
      .expire(numberKey, HOUR_SECONDS, 'NX')
      .incr(dayKey)
      .expire(dayKey, TWO_DAYS_SECONDS, 'NX')
      .exec();
    const forNumber = Number(answers?.[0]?.[1] ?? 0);
    const forDay = Number(answers?.[2]?.[1] ?? 0);

    if (forDay > limit) {
      // Once, on the first code past the ceiling, so it reaches Sentry without a flood.
      if (forDay === limit + 1) {
        reportProblem(this.logger, { limit }, "Mela's daily ceiling of SMS codes was reached");
      }

      return 'DAILY_LIMIT';
    }

    return forNumber > CODES_PER_NUMBER_PER_HOUR ? 'NUMBER_LIMIT' : 'ALLOWED';
  }

  private hash(phone: string): string {
    return createHmac('sha256', this.env.get('TICKET_SIGNING_SECRET'))
      .update(`sms-allowance:${phone}`)
      .digest('base64url');
  }
}
