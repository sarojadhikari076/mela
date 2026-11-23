import {
  DAILY_LIMIT_KEYS,
  LIMIT_KEYS,
  PER_EVENT_LIMIT_KEYS,
  type LimitKey,
  type OrganizationPlan,
} from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { LimitReachedError } from '../domain/limit-reached-error.js';
import { resolveLimit } from '../domain/limits.js';

import { OrganizationPolicies } from './organization-policies.js';
import { PlatformSettings } from './platform-settings.js';

/** Anything that can run a statement inside the caller's transaction, the tenant client's too. */
type Locker = Pick<Prisma.TransactionClient, '$executeRaw'>;
type Runner = Pick<Prisma.TransactionClient, '$queryRaw'>;

export type DailyLimitKey = (typeof DAILY_LIMIT_KEYS)[number];

type RoomArgs = {
  organizationId: string;
  key: LimitKey;
  /** How many the change adds. */
  adding?: number;
  /** For a per-event limit, the event, so two events don't wait on each other. */
  scope?: string;
  /** The limit, read with `limitFor` before the caller's transaction opened. */
  max: number;
  /** Counts what is there now, in the caller's transaction, on the caller's own table. */
  count: () => Promise<number>;
};

/** A module that owns a count tells the Plan page how much of a limit is used. */
type UsageCounter = (organizationId: string) => Promise<number>;

const isDaily = (key: LimitKey): key is DailyLimitKey =>
  (DAILY_LIMIT_KEYS as readonly string[]).includes(key);
const isPerEvent = (key: LimitKey) => (PER_EVENT_LIMIT_KEYS as readonly string[]).includes(key);

/**
 * Enforces an organisation's limits (decisions 492, 496 and 497). A count limit is checked in the
 * caller's own transaction, after a transaction-scoped advisory lock on the organisation and the
 * limit, so two creates racing at the limit run one after the other and the second sees the first.
 * A daily limit is one statement on `organization_daily_usage` that refuses to pass it.
 *
 * The limit itself is read before the caller's transaction opens and handed in as `max`. Its
 * settings and policies aren't tenant tables, so they can't be read through a tenant transaction,
 * and read on the pool inside one they wait for a second connection while the transaction holds
 * its first: with enough of those at once, none of them can go on.
 */
@Injectable()
export class OrganizationLimits {
  private readonly counters = new Map<LimitKey, UsageCounter>();

  constructor(
    private readonly policies: OrganizationPolicies,
    private readonly settings: PlatformSettings,
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  registerUsage(key: LimitKey, counter: UsageCounter): void {
    this.counters.set(key, counter);
  }

  async limitFor(organizationId: string, key: LimitKey): Promise<number> {
    const [policy, all] = await Promise.all([
      this.policies.policyFor(organizationId),
      this.settings.all(),
    ]);

    return resolveLimit(key, policy, { new: all['limits.new'], standard: all['limits.standard'] });
  }

  /** Throws `LIMIT_REACHED` unless the change fits. Call it inside the transaction that writes. */
  async assertRoom(
    transaction: Locker,
    { organizationId, key, adding = 1, scope = '', max, count }: RoomArgs,
  ): Promise<void> {
    await lock(transaction, `limit:${organizationId}:${key}:${scope}`);

    const used = await count();

    if (used + adding > max) {
      throw new LimitReachedError({ limit: key, used, max });
    }
  }

  /** The same, for how many organisations one account belongs to. */
  /** How many organisations one account may belong to; read before the transaction, like `limitFor`. */
  accountLimit(): Promise<number> {
    return this.settings.get('limits.organizationsPerAccount');
  }

  async assertAccountRoom(
    transaction: Locker,
    userId: string,
    max: number,
    count: () => Promise<number>,
  ): Promise<void> {
    await lock(transaction, `limit:account:${userId}`);

    const used = await count();

    if (used + 1 > max) {
      throw new LimitReachedError({ limit: 'organizationsPerAccount', used, max });
    }
  }

  /**
   * Uses `amount` of today's allowance, or throws having used none. One statement: the update only
   * happens while the total stays within the limit, so concurrent sends can't pass it together.
   */
  async consumeDaily(
    transaction: Runner,
    organizationId: string,
    key: DailyLimitKey,
    amount: number,
    max: number,
  ): Promise<void> {
    if (amount <= 0) {
      return;
    }

    const day = this.today();
    const rows =
      amount > max
        ? []
        : await transaction.$queryRaw<{ used: number }[]>`
            INSERT INTO "organization_daily_usage" ("organization_id", "key", "day", "used")
            VALUES (${organizationId}::uuid, ${key}, ${day}::date, ${amount})
            ON CONFLICT ("organization_id", "key", "day") DO UPDATE
              SET "used" = "organization_daily_usage"."used" + EXCLUDED."used"
              WHERE "organization_daily_usage"."used" + EXCLUDED."used" <= ${max}
            RETURNING "used"`;

    if (rows.length === 0) {
      throw new LimitReachedError({
        limit: key,
        used: await this.usedTodayIn(transaction, organizationId, key),
        max,
      });
    }
  }

  /**
   * Counts what was sent without refusing it, for a send that can't be taken back, such as tickets
   * a buyer has paid to get by SMS. `assertDailyRoom` is what stops the next one starting.
   */
  async recordDaily(organizationId: string, key: DailyLimitKey, amount: number): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO "organization_daily_usage" ("organization_id", "key", "day", "used")
      VALUES (${organizationId}::uuid, ${key}, ${this.today()}::date, ${amount})
      ON CONFLICT ("organization_id", "key", "day") DO UPDATE
        SET "used" = "organization_daily_usage"."used" + EXCLUDED."used"`;
  }

  /** Throws once today's allowance is used up, before anything new is started. */
  async assertDailyRoom(organizationId: string, key: DailyLimitKey): Promise<void> {
    const [max, used] = await Promise.all([
      this.limitFor(organizationId, key),
      this.usedToday(organizationId, key),
    ]);

    if (used >= max) {
      throw new LimitReachedError({ limit: key, used, max });
    }
  }

  /** Today's use, read in the caller's transaction by a statement any client may run. */
  private async usedTodayIn(
    transaction: Runner,
    organizationId: string,
    key: DailyLimitKey,
  ): Promise<number> {
    const [row] = await transaction.$queryRaw<{ used: number }[]>`
      SELECT "used" FROM "organization_daily_usage"
      WHERE "organization_id" = ${organizationId}::uuid AND "key" = ${key}
        AND "day" = ${this.today()}::date`;

    return row?.used ?? 0;
  }

  async usedToday(organizationId: string, key: DailyLimitKey): Promise<number> {
    const row = await this.prisma.organizationDailyUsage.findUnique({
      where: {
        organizationId_key_day: { organizationId, key, day: new Date(`${this.today()}T00:00:00Z`) },
      },
      select: { used: true },
    });

    return row?.used ?? 0;
  }

  /** Every limit with what is used: today's for a daily one, null for a per-event one. */
  async usage(organizationId: string): Promise<OrganizationPlan['limits']> {
    return Promise.all(
      LIMIT_KEYS.map(async (key) => {
        const counter = this.counters.get(key);
        const [limit, used] = await Promise.all([
          this.limitFor(organizationId, key),
          isDaily(key)
            ? this.usedToday(organizationId, key)
            : isPerEvent(key) || !counter
              ? null
              : counter(organizationId),
        ]);

        return { key, limit, used };
      }),
    );
  }

  /** The UTC date, which is the day a daily limit resets on. */
  private today(): string {
    return this.clock.now().toISOString().slice(0, 10);
  }
}

/** Held until the transaction ends, so it works through PgBouncer in transaction mode. */
async function lock(transaction: Locker, name: string): Promise<void> {
  await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${name}, 0))`;
}
