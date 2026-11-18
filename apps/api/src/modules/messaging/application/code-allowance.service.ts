import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { RedisService } from '#core/redis/redis.service.js';
import { Clock } from '#core/time/clock.js';

import { numberKey } from '../domain/number-key.js';

/** Codes one number may be sent in an hour, across every checkout (doc 07, "Tickets by phone"). */
const CODES_PER_NUMBER_PER_HOUR = 5;
/** Codes one address may be emailed, for Find my tickets and My data together (decision 803). */
const CODES_PER_ADDRESS = { hour: 5, day: 20 };

const HOUR_SECONDS = 3_600;
const TWO_DAYS_SECONDS = 172_800;

export type CodeAllowanceAnswer = 'ALLOWED' | 'NUMBER_LIMIT' | 'DAILY_LIMIT';

/** Whether one more code may be emailed to an address. */
export type AddressAllowanceAnswer = 'ALLOWED' | 'ADDRESS_LIMIT';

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

  /**
   * Five an hour and twenty a day to one address, whatever asks (decision 803): a checkout started
   * with someone else's address makes it known, so without this a loop of requests could email
   * them every minute. Counted only for a code that would otherwise go.
   */
  async takeAddress(email: string): Promise<AddressAllowanceAnswer> {
    const hashed = numberKey(this.env.get('TICKET_SIGNING_SECRET'), 'email-allowance', email);
    const hourKey = `email:codes:hour:${hashed}`;
    const dayKey = `email:codes:day:${hashed}:${this.clock.now().toISOString().slice(0, 10)}`;
    const answers = await this.redis
      .multi()
      .incr(hourKey)
      .expire(hourKey, HOUR_SECONDS, 'NX')
      .incr(dayKey)
      .expire(dayKey, TWO_DAYS_SECONDS, 'NX')
      .exec();
    const forHour = Number(answers?.[0]?.[1] ?? 0);
    const forDay = Number(answers?.[2]?.[1] ?? 0);

    return forHour > CODES_PER_ADDRESS.hour || forDay > CODES_PER_ADDRESS.day
      ? 'ADDRESS_LIMIT'
      : 'ALLOWED';
  }

  private hash(phone: string): string {
    return numberKey(this.env.get('TICKET_SIGNING_SECRET'), 'sms-allowance', phone);
  }
}
