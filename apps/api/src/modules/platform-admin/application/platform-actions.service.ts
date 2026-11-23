import type { DiscoveryDecision, PlatformNote, PlatformRole } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { AccountControls, SignInMethodPolicy } from '../../identity/index.js';
import { OrganizationsService } from '../../organizations/index.js';
import { FeatureGate } from '../../platform-settings/index.js';
import {
  CannotChangeOwnAccessError,
  PlatformTargetNotFoundError,
  QueueNotFoundError,
} from '../domain/platform-errors.js';
import { ROLE_LABELS } from '../domain/platform-roles.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';
import { writePlatformNotice } from '../infrastructure/platform-notices.js';

import { PlatformSystemService } from './platform-system.service.js';

/**
 * Every change Mela staff can make. Each goes through the module that owns the table, in
 * one transaction with its platform log entry, so nothing happens unrecorded. Doc 03: "every
 * action audited".
 */
@Injectable()
export class PlatformActionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
    private readonly log: PlatformAuditRepository,
    private readonly organizations: OrganizationsService,
    private readonly events: EventsService,
    private readonly accounts: AccountControls,
    private readonly system: PlatformSystemService,
    private readonly clock: Clock,
    private readonly features: FeatureGate,
    private readonly signIn: SignInMethodPolicy,
  ) {}

  suspendOrganization(id: string, reason: string): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const organization = found(await this.organizations.setSuspension(transaction, id, reason));

      await this.log.record(transaction, {
        action: 'ORGANIZATION_SUSPENDED',
        targetType: 'ORGANIZATION',
        targetId: id,
        targetLabel: organization.name,
        reason,
      });
      await writePlatformNotice(transaction, {
        kind: 'ORGANIZATION_SUSPENDED',
        organizationId: id,
        organizationName: organization.name,
        reason,
        actionedAt: this.clock.now().toISOString(),
      });
    });
  }

  reinstateOrganization(id: string): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const organization = found(await this.organizations.setSuspension(transaction, id, null));

      if (organization.wasSuspended) {
        await this.log.record(transaction, {
          action: 'ORGANIZATION_REINSTATED',
          targetType: 'ORGANIZATION',
          targetId: id,
          targetLabel: organization.name,
        });
      }
    });
  }

  /** The note itself is the record, so the log says one was added and not what it says. */
  addNote(organizationId: string, body: string): Promise<PlatformNote> {
    return this.prisma.$transaction(async (transaction) => {
      const organization = found(
        await transaction.organization.findUnique({
          where: { id: organizationId },
          select: { name: true },
        }),
      );
      const note = await this.log.addNote(transaction, organizationId, body);

      await this.log.record(transaction, {
        action: 'ORGANIZATION_NOTE_ADDED',
        targetType: 'ORGANIZATION',
        targetId: organizationId,
        targetLabel: organization.name,
      });

      return note;
    });
  }

  decideDiscovery(eventId: string, { decision, reason }: DiscoveryDecision): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const event = found(await this.events.setDiscovery(transaction, eventId, decision));

      // Decision 498: listing waits while discovery is off for the organisation; the write rolls back.
      if (decision === 'APPROVED') {
        await this.features.assertOn(event.organizationId, 'discovery');
      }

      await this.log.record(transaction, {
        action: decision === 'APPROVED' ? 'EVENT_DISCOVERY_APPROVED' : 'EVENT_DISCOVERY_REJECTED',
        targetType: 'EVENT',
        targetId: eventId,
        targetLabel: event.name,
        reason: reason || null,
        details: { organizationId: event.organizationId },
      });
    });
  }

  takeDownEvent(eventId: string, reason: string): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const event = found(await this.events.setTakedown(transaction, eventId, reason));

      await this.log.record(transaction, {
        action: 'EVENT_TAKEN_DOWN',
        targetType: 'EVENT',
        targetId: eventId,
        targetLabel: event.name,
        reason,
        details: { organizationId: event.organizationId },
      });
      await writePlatformNotice(transaction, {
        kind: 'EVENT_TAKEN_DOWN',
        organizationId: event.organizationId,
        organizationName: event.organizationName,
        eventId,
        eventName: event.name,
        reason,
        actionedAt: this.clock.now().toISOString(),
      });
    });
  }

  restoreEvent(eventId: string): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const event = found(await this.events.setTakedown(transaction, eventId, null));

      if (event.wasDown) {
        await this.log.record(transaction, {
          action: 'EVENT_RESTORED',
          targetType: 'EVENT',
          targetId: eventId,
          targetLabel: event.name,
          details: { organizationId: event.organizationId },
        });
      }
    });
  }

  disableUser(userId: string, reason: string): Promise<void> {
    this.refuseSelf(userId);

    return this.prisma.$transaction(async (transaction) => {
      const user = found(await this.accounts.disable(transaction, userId, reason));

      await this.log.record(transaction, {
        action: 'USER_DISABLED',
        targetType: 'USER',
        targetId: userId,
        targetLabel: label(user),
        reason,
        details: { sessionsEnded: String(user.sessions) },
      });
      await writePlatformNotice(transaction, {
        kind: 'ACCOUNT_DISABLED',
        userId,
        reason,
        actionedAt: this.clock.now().toISOString(),
      });
    });
  }

  enableUser(userId: string): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const user = found(await this.accounts.enable(transaction, userId));

      await this.log.record(transaction, {
        action: 'USER_ENABLED',
        targetType: 'USER',
        targetId: userId,
        targetLabel: label(user),
      });
    });
  }

  revokeSessions(userId: string): Promise<{ sessions: number }> {
    return this.prisma.$transaction(async (transaction) => {
      const user = found(await this.accounts.revokeSessions(transaction, userId));

      await this.log.record(transaction, {
        action: 'USER_SESSIONS_REVOKED',
        targetType: 'USER',
        targetId: userId,
        targetLabel: label(user),
        details: { sessionsEnded: String(user.sessions) },
      });

      return { sessions: user.sessions };
    });
  }

  /** Only once support has checked who's asking, which the reason must say. */
  resetTwoFactor(userId: string, reason: string): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const user = found(await this.accounts.resetTwoFactor(transaction, userId));

      await this.log.record(transaction, {
        action: 'USER_TWO_FACTOR_RESET',
        targetType: 'USER',
        targetId: userId,
        targetLabel: label(user),
        reason,
        details: { wasOn: user.wasEnabled ? 'yes' : 'no' },
      });
      await writePlatformNotice(transaction, {
        kind: 'TWO_FACTOR_RESET',
        userId,
        reason,
        actionedAt: this.clock.now().toISOString(),
      });
    });
  }

  /**
   * Only an admin can call this, and never on themselves, so whoever calls it stays an admin and
   * Mela can't be left with none.
   */
  async setPlatformRole(userId: string, role: PlatformRole | null, reason: string): Promise<void> {
    this.refuseSelf(userId);

    // Staff sign in to the console with a password and a second factor, never a code (1058).
    if (role !== null) {
      await this.signIn.assertLasting(
        userId,
        'This account signs in only with a code. They need to set a password, or connect Google or Apple, first.',
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      const user = found(await this.accounts.setPlatformRole(transaction, userId, role));

      if (user.before === role) {
        return;
      }

      await this.log.record(transaction, {
        action: 'USER_PLATFORM_ROLE_CHANGED',
        targetType: 'USER',
        targetId: userId,
        targetLabel: label(user),
        details: { from: ROLE_LABELS[user.before ?? 'NONE'], to: ROLE_LABELS[role ?? 'NONE'] },
        reason,
      });
    });
  }

  async retryQueue(name: string): Promise<{ retried: number }> {
    const retried = await this.system.retryFailed(name);

    if (retried === null) {
      throw new QueueNotFoundError();
    }

    await this.prisma.$transaction((transaction) =>
      this.log.record(transaction, {
        action: 'QUEUE_FAILURES_RETRIED',
        targetType: 'SYSTEM',
        targetId: name,
        targetLabel: name,
        details: { jobs: String(retried) },
      }),
    );

    return { retried };
  }

  private refuseSelf(userId: string): void {
    if (this.audit.actor?.id === userId) {
      throw new CannotChangeOwnAccessError();
    }
  }
}

function found<Target>(target: Target | null): Target {
  if (!target) {
    throw new PlatformTargetNotFoundError();
  }

  return target;
}

type LabelArgs = { name: string; email: string };

function label({ name, email }: LabelArgs): string {
  return `${name} (${email})`;
}
