import {
  platformAuditEntrySchema,
  platformNoteSchema,
  type ListPlatformAuditQuery,
  type PlatformAction,
  type PlatformAuditEntry,
  type PlatformAuditList,
  type PlatformNote,
  type PlatformTarget,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { keysetPage, NEWEST_FIRST, seekPage, TOTAL_CAP, withSeek } from '#core/http/keyset.js';
import { everyWord } from '#core/http/pagination.js';

const SEARCHED_FIELDS = ['actorName', 'actorEmail', 'targetLabel', 'reason'] as const;
const HISTORY_LIMIT = 50;

export type PlatformRecord = {
  action: PlatformAction;
  targetType: PlatformTarget;
  targetId: string;
  targetLabel: string;
  reason?: string | null;
  details?: Record<string, string>;
};

type EntryRow = {
  id: string;
  action: string;
  actorName: string;
  actorEmail: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  reason: string | null;
  details: Prisma.JsonValue;
  createdAt: Date;
};

function toEntry({ createdAt, ...row }: EntryRow): PlatformAuditEntry {
  return platformAuditEntrySchema.parse({ ...row, createdAt: createdAt.toISOString() });
}

/**
 * The platform log and support's notes, the two tables this module owns. Writes take the caller's
 * transaction, so a staff action and its entry succeed or fail together.
 */
@Injectable()
export class PlatformAuditRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
  ) {}

  /** Throws rather than recording nobody, so a staff action can never be anonymous. */
  async record(transaction: Prisma.TransactionClient, record: PlatformRecord): Promise<void> {
    const actor = this.audit.actor;

    if (!actor) {
      throw new Error('No actor in context. Is this route missing a policy?');
    }

    await transaction.platformAuditEntry.create({
      data: {
        ...record,
        reason: record.reason ?? null,
        ...(record.details && { details: record.details }),
        actorId: actor.id,
        actorName: actor.name,
        actorEmail: actor.email,
        ip: actor.ip,
      },
    });
  }

  async list(query: ListPlatformAuditQuery): Promise<PlatformAuditList> {
    const where = {
      ...(query.target && { targetType: query.target }),
      AND: everyWord(query.q, SEARCHED_FIELDS),
    };
    const seek = seekPage(query, NEWEST_FIRST);
    const [rows, counted] = await Promise.all([
      this.prisma.platformAuditEntry.findMany({
        where: withSeek(where, seek),
        orderBy: { id: 'desc' },
        skip: seek.skip,
        take: seek.take,
      }),
      this.prisma.platformAuditEntry.count({ where, take: TOTAL_CAP + 1 }),
    ]);

    return keysetPage(rows.map(toEntry), rows, counted, query, NEWEST_FIRST);
  }

  /** What staff have done to one organisation, event or person, newest first. */
  async historyOf(targetIds: string[]): Promise<PlatformAuditEntry[]> {
    const rows = await this.prisma.platformAuditEntry.findMany({
      where: { targetId: { in: targetIds } },
      orderBy: { id: 'desc' },
      take: HISTORY_LIMIT,
    });

    return rows.map(toEntry);
  }

  async addNote(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    body: string,
  ): Promise<PlatformNote> {
    const actor = this.audit.actor;

    if (!actor) {
      throw new Error('No actor in context. Is this route missing a policy?');
    }

    const note = await transaction.platformNote.create({
      data: { organizationId, body, authorId: actor.id, authorName: actor.name },
    });

    return toNote(note);
  }

  async notesFor(organizationId: string): Promise<PlatformNote[]> {
    const notes = await this.prisma.platformNote.findMany({
      where: { organizationId },
      orderBy: { id: 'desc' },
      take: HISTORY_LIMIT,
    });

    return notes.map(toNote);
  }
}

type ToNoteArgs = {
  id: string;
  authorName: string;
  body: string;
  createdAt: Date;
};

function toNote({ id, authorName, body, createdAt }: ToNoteArgs): PlatformNote {
  return platformNoteSchema.parse({ id, authorName, body, createdAt: createdAt.toISOString() });
}
