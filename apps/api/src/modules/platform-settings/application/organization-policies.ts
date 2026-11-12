import {
  advanceLimitsSchema,
  featureSwitchesSchema,
  limitOverridesSchema,
  SUPPORTED_CURRENCIES,
  type EffectiveFee,
  type OrganizationPolicy,
  type SmsFees,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import type { FeeSchedule } from '@mela/pricing';
import { Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';

import { Clock } from '#core/time/clock.js';

import { resolveFee, resolveHoldDays, resolveSmsFees } from '../domain/fee-resolution.js';
import {
  OrganizationPolicyRepository,
  type OverrideRow,
  type PolicyRow,
} from '../infrastructure/organization-policy.repository.js';

import { PlatformSettings, SETTINGS_TTL_MS } from './platform-settings.js';
import { SettingsChanges } from './settings-changes.js';

/** Organisations whose terms are kept in memory at once. The oldest goes first. */
const MAX_CACHED = 1_000;

type Entry = { policy: OrganizationPolicy; overrides: OverrideRow[]; loadedAt: number };

/** What a checkout or a box office sale is priced on, fixed when it opens (decision 495). */
export type ChargeTerms = { fee: FeeSchedule; sms: SmsFees | null };

/**
 * The read API every other module uses for an organisation's terms (decision 491): its policy,
 * its fee in a currency, what a sale is charged, and how long its payouts wait. Each organisation's
 * terms are cached briefly, and dropped in every process when staff change them.
 */
@Injectable()
export class OrganizationPolicies {
  private readonly logger = new Logger(OrganizationPolicies.name);
  private readonly cache = new Map<string, Entry>();
  private generation = 0;

  constructor(
    private readonly repository: OrganizationPolicyRepository,
    private readonly settings: PlatformSettings,
    private readonly clock: Clock,
    changes: SettingsChanges,
  ) {
    changes.listen((change) => {
      this.generation += 1;

      if (change === null) {
        this.cache.clear();
      } else if (change.scope === 'organization') {
        this.cache.delete(change.organizationId);
      }
    });
  }

  async policyFor(organizationId: string): Promise<OrganizationPolicy> {
    return (await this.entryFor(organizationId)).policy;
  }

  /** Override, then platform setting, then the code's default. */
  async feeScheduleFor(organizationId: string, currency: string): Promise<FeeSchedule> {
    const { percentBp, fixedMinor, capMinor } = await this.resolvedFee(organizationId, currency);

    return { percentBp, fixedMinor, capMinor };
  }

  /** The fee and SMS prices a new checkout or box office sale in this currency is charged. */
  async chargeTermsFor(organizationId: string, currency: string): Promise<ChargeTerms> {
    const [fee, sms] = await Promise.all([
      this.feeScheduleFor(organizationId, currency),
      this.settings.get('fees.sms'),
    ]);

    return { fee, sms: resolveSmsFees(currency, sms) };
  }

  /** Every currency's fee as this organisation is charged it now, with where it came from. */
  async effectiveFees(organizationId: string): Promise<EffectiveFee[]> {
    return Promise.all(
      SUPPORTED_CURRENCIES.map(async (currency) => ({
        currency,
        ...(await this.resolvedFee(organizationId, currency)),
      })),
    );
  }

  /** Days a payout waits. Stream A applies it. */
  async payoutHoldDaysFor(organizationId: string): Promise<number> {
    const [policy, settings] = await Promise.all([
      this.policyFor(organizationId),
      this.settings.all(),
    ]);

    return resolveHoldDays(policy, {
      holdDaysNew: settings['payouts.holdDaysNew'],
      holdDaysStandard: settings['payouts.holdDaysStandard'],
    });
  }

  private async resolvedFee(organizationId: string, currency: string) {
    const [{ overrides }, platform] = await Promise.all([
      this.entryFor(organizationId),
      this.settings.get('fees.schedules'),
    ]);

    return resolveFee({ currency, overrides, platform, now: this.clock.now() });
  }

  private async entryFor(organizationId: string): Promise<Entry> {
    const now = this.clock.now();
    const cached = this.cache.get(organizationId);

    if (cached && now.getTime() - cached.loadedAt < SETTINGS_TTL_MS) {
      return cached;
    }

    const generation = this.generation;
    const [row, overrides] = await Promise.all([
      this.repository.find(organizationId),
      this.repository.liveOverrides(organizationId, now),
    ]);
    const entry = { policy: this.toPolicy(row), overrides, loadedAt: now.getTime() };

    if (generation === this.generation) {
      this.cache.delete(organizationId);
      this.cache.set(organizationId, entry);

      if (this.cache.size > MAX_CACHED) {
        const oldest = this.cache.keys().next();

        if (!oldest.done) {
          this.cache.delete(oldest.value);
        }
      }
    }

    return entry;
  }

  /** No row is a new organisation with nothing overridden. */
  toPolicy(row: PolicyRow | null): OrganizationPolicy {
    if (!row) {
      return {
        trustLevel: 'NEW',
        limitOverrides: {},
        featureOverrides: {},
        payoutHoldDays: null,
        advanceLimits: {},
        updatedAt: null,
      };
    }

    return {
      trustLevel: row.trustLevel,
      limitOverrides: this.parsed(limitOverridesSchema, row.limitOverrides, 'limits'),
      featureOverrides: this.parsed(featureSwitchesSchema, row.featureOverrides, 'features'),
      payoutHoldDays: row.payoutHoldDays,
      advanceLimits: this.parsed(advanceLimitsSchema, row.advanceLimits, 'advances'),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /** A stored override that no longer parses is dropped and logged, never trusted. */
  private parsed<Schema extends z.ZodType>(
    schema: Schema,
    stored: Prisma.JsonValue,
    part: string,
  ): z.infer<Schema> {
    const parsed = schema.safeParse(stored);

    if (!parsed.success) {
      this.logger.warn({ part }, 'An organisation’s stored overrides no longer parse');

      return schema.parse({});
    }

    return parsed.data;
  }
}
