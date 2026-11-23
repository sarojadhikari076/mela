import { createHash } from 'node:crypto';

import { stableSerialise } from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';

import { reportProblem } from '../errors/report-problem.js';

import { RedisService } from './redis.service.js';

type RememberArgs<Schema extends z.ZodType> = {
  /** What the value is, such as `discovery:list`; the key adds a digest of `of`. */
  name: string;
  /** What it was computed from: the same inputs share one entry, in any key order. */
  of: unknown;
  seconds: number;
  /** Reads a kept value back, so a stale or foreign shape is refused rather than trusted. */
  schema: Schema;
  compute: () => Promise<z.infer<Schema>>;
};

/**
 * A value kept in Redis for a few seconds, so a read every replica is asked at once is worked out
 * once (decision 1062). A miss, or Redis being away, computes the value: a public page is never
 * refused because its cache is.
 */
@Injectable()
export class JsonCache {
  private readonly logger = new Logger(JsonCache.name);

  constructor(private readonly redis: RedisService) {}

  async remember<Schema extends z.ZodType>({
    name,
    of,
    seconds,
    schema,
    compute,
  }: RememberArgs<Schema>): Promise<z.infer<Schema>> {
    if (seconds <= 0) {
      return compute();
    }

    const key = `${name}:${createHash('sha256').update(stableSerialise(of)).digest('base64url')}`;
    const kept = await this.read(key);
    const parsed = kept === null ? null : schema.safeParse(JSON.parse(kept));

    if (parsed?.success === true) {
      return parsed.data;
    }

    const value = await compute();

    await this.redis.set(key, JSON.stringify(value), 'EX', seconds).catch((error: unknown) => {
      reportProblem(this.logger, { err: error, name }, 'A cached value could not be kept');
    });

    return value;
  }

  private async read(key: string): Promise<string | null> {
    try {
      return await this.redis.get(key);
    } catch (error) {
      reportProblem(this.logger, { err: error }, 'A cached value could not be read');

      return null;
    }
  }
}
