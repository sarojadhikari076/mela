import type {
  ListPlatformComplaintsQuery,
  PlatformComplaintDetail,
  PlatformComplaintList,
} from '@mela/contracts';
import { languageOf } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toPage } from '#core/http/pagination.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { Clock } from '#core/time/clock.js';

import {
  COMPLAINT_REPLIED_TOPIC,
  ComplaintsRepository,
  toPlatformComplaint,
} from '../../complaints/index.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';

/**
 * Mela's complaints desk (decision 501): staff, admins and support alike, take a complaint, answer
 * the buyer by email in their language, and resolve it, each in the platform log.
 */
@Injectable()
export class PlatformComplaintsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
    private readonly log: PlatformAuditRepository,
    private readonly complaints: ComplaintsRepository,
    private readonly clock: Clock,
  ) {}

  async list(query: ListPlatformComplaintsQuery): Promise<PlatformComplaintList> {
    const now = this.clock.now();
    const { rows, total } = await this.complaints.list(query, this.actor().id, now);
    const names = await this.complaints.organizationNames(
      rows.flatMap(({ organizationId }) => (organizationId ? [organizationId] : [])),
    );

    return toPage(
      rows.map((row) => toPlatformComplaint(row, names.get(row.organizationId ?? '') ?? null, now)),
      total,
      query,
    );
  }

  async find(id: string): Promise<PlatformComplaintDetail> {
    const row = await this.complaints.find(id);

    if (!row) {
      throw new PlatformTargetNotFoundError();
    }

    const names = await this.complaints.organizationNames(
      row.organizationId ? [row.organizationId] : [],
    );

    return {
      ...toPlatformComplaint(row, names.get(row.organizationId ?? '') ?? null, this.clock.now()),
      phone: row.phone,
      message: row.message,
      language: languageOf(row.language),
      assigneeId: row.assigneeId,
      replies: row.replies.map(({ id: replyId, authorName, body, createdAt }) => ({
        id: replyId,
        authorName,
        body,
        createdAt: createdAt.toISOString(),
      })),
    };
  }

  /** Takes it, or with `isMine` false, puts it back for anyone. */
  assign(id: string, isMine: boolean): Promise<void> {
    const actor = this.actor();

    return this.change(id, async (transaction, reference) => {
      await this.complaints.assign(transaction, id, isMine ? actor : null);
      await this.log.record(transaction, {
        action: 'COMPLAINT_ASSIGNED',
        targetType: 'COMPLAINT',
        targetId: id,
        targetLabel: reference,
        details: { to: isMine ? actor.name : 'nobody' },
      });
    });
  }

  /** The reply goes to the buyer by email, in the language they wrote in, through the outbox. */
  reply(id: string, body: string): Promise<void> {
    const actor = this.actor();

    return this.change(id, async (transaction, reference) => {
      const replyId = await this.complaints.addReply(transaction, {
        complaintId: id,
        authorId: actor.id,
        authorName: actor.name,
        body,
      });

      await writeOutboxEvent(transaction, COMPLAINT_REPLIED_TOPIC, { complaintId: id, replyId });
      await this.log.record(transaction, {
        action: 'COMPLAINT_REPLIED',
        targetType: 'COMPLAINT',
        targetId: id,
        targetLabel: reference,
      });
    });
  }

  resolve(id: string, reason: string): Promise<void> {
    return this.change(id, async (transaction, reference) => {
      if (await this.complaints.resolve(transaction, id, this.clock.now())) {
        await this.log.record(transaction, {
          action: 'COMPLAINT_RESOLVED',
          targetType: 'COMPLAINT',
          targetId: id,
          targetLabel: reference,
          reason,
        });
      }
    });
  }

  private async change(
    id: string,
    work: (transaction: Prisma.TransactionClient, reference: string) => Promise<void>,
  ): Promise<void> {
    const row = await this.complaints.find(id);

    if (!row) {
      throw new PlatformTargetNotFoundError();
    }

    await this.prisma.$transaction((transaction) => work(transaction, row.reference));
  }

  private actor(): { id: string; name: string } {
    const actor = this.audit.actor;

    if (!actor) {
      throw new Error('No actor in context. Is this route missing a policy?');
    }

    return actor;
  }
}
