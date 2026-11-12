import {
  PLATFORM_SETTINGS,
  type CreateFeeOverride,
  type PlatformSettingKey,
  type UpdateOrganizationPolicy,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';
import { ZodValidationException } from 'nestjs-zod';
import { z } from 'zod';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import {
  OrganizationPolicies,
  OrganizationPolicyRepository,
  overrideState,
  PlatformSettings,
  PlatformSettingsRepository,
  SettingsChanges,
} from '../../platform-settings/index.js';
import {
  FeeOverrideNotFoundError,
  FeeOverrideOverlapsError,
  FeeOverrideStartsInPastError,
  PlatformTargetNotFoundError,
} from '../domain/platform-errors.js';
import { describeChange } from '../domain/policy-change.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';

const OVERLAP_CONSTRAINT = 'organization_fee_override_no_overlap';

/** A start this close to now is "now": the form's clock and the server's are not the same clock. */
const START_GRACE_MS = 60_000;

/**
 * Staff changing Mela's settings and an organisation's terms (decisions 490 to 495). Each change is
 * one transaction with its platform log entry, saying why and what it was before, and every
 * process drops its cached copy once it commits.
 */
@Injectable()
export class PlatformPolicyActionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
    private readonly log: PlatformAuditRepository,
    private readonly settings: PlatformSettings,
    private readonly settingsStore: PlatformSettingsRepository,
    private readonly policies: OrganizationPolicies,
    private readonly policyStore: OrganizationPolicyRepository,
    private readonly changes: SettingsChanges,
    private readonly clock: Clock,
  ) {}

  async updateSetting(key: PlatformSettingKey, value: unknown, reason: string): Promise<void> {
    const parsed = PLATFORM_SETTINGS[key].schema.safeParse(value);

    if (!parsed.success) {
      throw new ZodValidationException(
        new z.ZodError(
          parsed.error.issues.map((issue) => ({ ...issue, path: ['value', ...issue.path] })),
        ),
      );
    }

    await this.prisma.$transaction(async (transaction) => {
      const before = this.settings.parse(
        key,
        await this.settingsStore.findForUpdate(transaction, key),
      );
      const details = describeChange({ [key]: before }, { [key]: parsed.data });

      if (Object.keys(details).length === 0) {
        return;
      }

      await this.settingsStore.save(transaction, key, parsed.data, this.actor(), this.clock.now());
      await this.log.record(transaction, {
        action: 'PLATFORM_SETTING_CHANGED',
        targetType: 'SYSTEM',
        targetId: key,
        targetLabel: key,
        reason,
        details,
      });
    });

    this.changes.publish({ scope: 'platform' });
  }

  async updatePolicy(
    organizationId: string,
    { reason, ...change }: UpdateOrganizationPolicy,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const name = await this.organizationName(transaction, organizationId);
      const before = this.policies.toPolicy(
        await this.policyStore.findForUpdate(transaction, organizationId),
      );
      const was: Record<string, unknown> = { ...before };
      delete was.updatedAt;
      const details = describeChange(was, change);

      if (Object.keys(details).length === 0) {
        return;
      }

      await this.policyStore.save(transaction, organizationId, change, this.clock.now());
      await this.log.record(transaction, {
        action: 'ORGANIZATION_POLICY_CHANGED',
        targetType: 'ORGANIZATION',
        targetId: organizationId,
        targetLabel: name,
        reason,
        details,
      });
    });

    this.changes.publish({ scope: 'organization', organizationId });
  }

  /**
   * A negotiated fee from now, or from a time ahead. Never from the past: an order already placed
   * keeps the schedule it was charged on, and a checkout already open keeps the one it opened on.
   */
  async addFeeOverride(organizationId: string, input: CreateFeeOverride): Promise<void> {
    const now = this.clock.now();
    const validFrom = input.validFrom ? new Date(input.validFrom) : now;
    const validTo = input.validTo ? new Date(input.validTo) : null;

    if (validFrom.getTime() < now.getTime() - START_GRACE_MS) {
      throw new FeeOverrideStartsInPastError();
    }

    const start = validFrom < now ? now : validFrom;

    if (validTo !== null && validTo <= start) {
      throw new FeeOverrideStartsInPastError();
    }

    try {
      await this.prisma.$transaction(async (transaction) => {
        const name = await this.organizationName(transaction, organizationId);
        const actor = this.actor();
        const id = await this.policyStore.addOverride(transaction, {
          organizationId,
          currency: input.currency,
          percentBp: input.percentBp,
          fixedMinor: input.fixedMinor,
          capMinor: input.capMinor,
          validFrom: start,
          validTo,
          reason: input.reason,
          createdById: actor.id,
          createdByName: actor.name,
        });

        await this.log.record(transaction, {
          action: 'ORGANIZATION_FEE_OVERRIDE_ADDED',
          targetType: 'ORGANIZATION',
          targetId: organizationId,
          targetLabel: name,
          reason: input.reason,
          details: {
            override: id,
            currency: input.currency,
            percentBp: String(input.percentBp),
            fixedMinor: String(input.fixedMinor),
            capMinor: String(input.capMinor),
            from: start.toISOString(),
            to: validTo?.toISOString() ?? 'open-ended',
          },
        });
      });
    } catch (error) {
      throw violates(error, OVERLAP_CONSTRAINT) ? new FeeOverrideOverlapsError() : error;
    }

    this.changes.publish({ scope: 'organization', organizationId });
  }

  /** Ends one in force now, or withdraws one that hasn't begun. Checkouts already open keep it. */
  async endFeeOverride(organizationId: string, overrideId: string, reason: string): Promise<void> {
    const now = this.clock.now();

    await this.prisma.$transaction(async (transaction) => {
      const name = await this.organizationName(transaction, organizationId);
      const override = await this.policyStore.findOverride(transaction, organizationId, overrideId);

      if (!override) {
        throw new FeeOverrideNotFoundError();
      }

      const state = overrideState(override, now);

      if (state === 'ENDED') {
        return;
      }

      if (state === 'SCHEDULED') {
        await this.policyStore.removeOverride(transaction, overrideId);
      } else {
        await this.policyStore.endOverride(transaction, overrideId, now);
      }

      await this.log.record(transaction, {
        action: 'ORGANIZATION_FEE_OVERRIDE_ENDED',
        targetType: 'ORGANIZATION',
        targetId: organizationId,
        targetLabel: name,
        reason,
        details: {
          override: overrideId,
          currency: override.currency,
          ended: state === 'SCHEDULED' ? 'withdrawn before it began' : now.toISOString(),
        },
      });
    });

    this.changes.publish({ scope: 'organization', organizationId });
  }

  private async organizationName(
    transaction: Prisma.TransactionClient,
    organizationId: string,
  ): Promise<string> {
    const organization = await transaction.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });

    if (!organization) {
      throw new PlatformTargetNotFoundError();
    }

    return organization.name;
  }

  private actor(): { id: string; name: string } {
    const actor = this.audit.actor;

    if (!actor) {
      throw new Error('No actor in context. Is this route missing a policy?');
    }

    return actor;
  }
}

/**
 * Whether a database constraint refused the write. An exclusion constraint has no Prisma code of
 * its own, so this looks for the constraint's name, which Postgres puts in the message.
 */
function violates(error: unknown, constraint: string): boolean {
  const text = (value: unknown): string =>
    value instanceof Error ? `${value.message} ${text(value.cause)}` : '';

  return text(error).includes(constraint) || JSON.stringify(error ?? null).includes(constraint);
}
