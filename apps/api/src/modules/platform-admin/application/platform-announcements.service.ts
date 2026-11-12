import type {
  AnnouncementState,
  CreateAnnouncement,
  PlatformAnnouncementList,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { AnnouncementsRepository, toPlatformAnnouncement } from '../../platform-settings/index.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';

type Window = { startsAt: Date; endsAt: Date };

const stateOf = ({ startsAt, endsAt }: Window, now: Date) =>
  (now < startsAt ? 'SCHEDULED' : now < endsAt ? 'SHOWING' : 'ENDED') satisfies AnnouncementState;

/** Staff publishing and ending notices to organisers, each in the platform log (decision 500). */
@Injectable()
export class PlatformAnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
    private readonly log: PlatformAuditRepository,
    private readonly announcements: AnnouncementsRepository,
    private readonly clock: Clock,
  ) {}

  async list(): Promise<PlatformAnnouncementList> {
    const now = this.clock.now();

    return {
      items: (await this.announcements.list()).map((row) =>
        toPlatformAnnouncement(row, stateOf(row, now)),
      ),
    };
  }

  publish({ reason, currency, organizationIds, ...input }: CreateAnnouncement): Promise<void> {
    const actor = this.audit.actor;

    if (!actor) {
      throw new Error('No actor in context. Is this route missing a policy?');
    }

    return this.prisma.$transaction(async (transaction) => {
      const id = await this.announcements.create(transaction, {
        ...input,
        // Only what the audience uses is kept, which the table's CHECKs hold.
        currency: input.audience === 'CURRENCY' ? (currency ?? null) : null,
        organizationIds: input.audience === 'ORGANIZATIONS' ? (organizationIds ?? []) : [],
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
        createdById: actor.id,
        createdByName: actor.name,
      });

      await this.log.record(transaction, {
        action: 'ANNOUNCEMENT_PUBLISHED',
        targetType: 'SYSTEM',
        targetId: id,
        targetLabel: input.titleEn,
        reason,
        details: {
          audience: input.audience,
          severity: input.severity,
          from: input.startsAt,
          to: input.endsAt,
        },
      });
    });
  }

  end(id: string, reason: string): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const ended = await this.announcements.end(transaction, id, this.clock.now());

      if (!ended) {
        throw new PlatformTargetNotFoundError();
      }

      await this.log.record(transaction, {
        action: 'ANNOUNCEMENT_ENDED',
        targetType: 'SYSTEM',
        targetId: id,
        targetLabel: ended.titleEn,
        reason,
      });
    });
  }
}
