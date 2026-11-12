import { VIEW_AS_ORGANIZER_MINUTES, type PlatformViewStarted } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { ViewGrantsRepository } from '../../platform-settings/index.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';

const MINUTE_MS = 60_000;

/** The pages a view kept, as the log shows them, short enough for one entry. */
const MAX_LOGGED_PAGES_LENGTH = 2_000;

/**
 * Staff viewing an organisation's dashboard, read only (decision 499). Starting and ending are in
 * the platform log, and ending lists the pages that were opened. Starting a view ends any other
 * first, so a person has one at a time.
 */
@Injectable()
export class PlatformViewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
    private readonly log: PlatformAuditRepository,
    private readonly grants: ViewGrantsRepository,
    private readonly clock: Clock,
  ) {}

  start(organizationId: string, reason: string): Promise<PlatformViewStarted> {
    const now = this.clock.now();
    const expiresAt = new Date(now.getTime() + VIEW_AS_ORGANIZER_MINUTES * MINUTE_MS);

    return this.prisma.$transaction(async (transaction) => {
      const organization = await transaction.organization.findUnique({
        where: { id: organizationId },
        select: { name: true },
      });

      if (!organization) {
        throw new PlatformTargetNotFoundError();
      }

      await this.endOpen(transaction, now);
      await this.grants.start(transaction, {
        staffUserId: this.actorId(),
        organizationId,
        reason,
        expiresAt,
      });
      await this.log.record(transaction, {
        action: 'VIEW_AS_ORGANIZER_STARTED',
        targetType: 'ORGANIZATION',
        targetId: organizationId,
        targetLabel: organization.name,
        reason,
        details: { until: expiresAt.toISOString() },
      });

      return { expiresAt: expiresAt.toISOString() };
    });
  }

  /** Ends the person's view, if they have one, which a view that has run out still needs. */
  end(): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      await this.endOpen(transaction, this.clock.now());
    });
  }

  private async endOpen(transaction: Prisma.TransactionClient, now: Date): Promise<void> {
    const open = await this.grants.unended(transaction, this.actorId());

    if (!open) {
      return;
    }

    const endedAt = open.expiresAt < now ? open.expiresAt : now;
    const organization = await transaction.organization.findUnique({
      where: { id: open.organizationId },
      select: { name: true },
    });

    await this.grants.end(transaction, open.id, endedAt);
    await this.log.record(transaction, {
      action: 'VIEW_AS_ORGANIZER_ENDED',
      targetType: 'ORGANIZATION',
      targetId: open.organizationId,
      targetLabel: organization?.name ?? open.organizationId,
      details: {
        ended: endedAt.toISOString(),
        pages: open.viewedPaths.join(', ').slice(0, MAX_LOGGED_PAGES_LENGTH) || 'none',
      },
    });
  }

  private actorId(): string {
    const actor = this.audit.actor;

    if (!actor) {
      throw new Error('No actor in context. Is this route missing a policy?');
    }

    return actor.id;
  }
}
