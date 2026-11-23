import type { AccountIssue } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { signIssue } from '../domain/issue-access.js';

/** The most reports an account lists, newest activity first. */
const ACCOUNT_REPORTS_LIMIT = 100;

export type AccountReporter = {
  userId: string;
  /** The addresses the account proved, whose reports made anywhere it reaches (decision 455). */
  emails: readonly string[];
};

/**
 * The reports a buyer account can follow (decision 1049): those it made signed in, and those made
 * with an address it proved, as My data reaches them. A person is not a tenant, so this reads across
 * organisations with the raw client, keyed only on what the session proves. Each comes with the
 * token its emailed link carries, which opens it on the reporter's own routes.
 */
@Injectable()
export class AccountReports {
  constructor(
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
  ) {}

  async listFor({ userId, emails }: AccountReporter): Promise<AccountIssue[]> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const rows = await this.prisma.issue.findMany({
      where: {
        source: { not: 'STAFF' },
        OR: [
          { reporterUserId: userId },
          ...(emails.length > 0 ? [{ reporterEmail: { in: [...emails] } }] : []),
        ],
      },
      select: {
        id: true,
        reference: true,
        kind: true,
        status: true,
        summary: true,
        linkVersion: true,
        createdAt: true,
        lastActivityAt: true,
        event: { select: { name: true } },
        // The last word the reporter can see, which says whether a reply waits for them.
        messages: {
          where: { isInternal: false, authorType: { not: 'SYSTEM' } },
          select: { authorType: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { lastActivityAt: 'desc' },
      take: ACCOUNT_REPORTS_LIMIT,
    });

    return rows.map((row) => ({
      reference: row.reference,
      kind: row.kind,
      status: row.status,
      summary: row.summary,
      eventName: row.event.name,
      createdAt: row.createdAt.toISOString(),
      lastActivityAt: row.lastActivityAt.toISOString(),
      hasReply: row.messages[0]?.authorType === 'STAFF',
      token: signIssue(row.id, row.linkVersion, secret),
    }));
  }
}
