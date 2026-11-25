import type { ContactInvitation } from '@mela/contracts';
import { Global, Injectable, Module } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { ContactHistory } from '../../contacts/index.js';
import { OPEN_TO_FAMILY } from '../../occasions/index.js';

/**
 * The functions a contact was invited to (decision 1126), read across functions by the households
 * that came from it, so through `PrismaService`, as a household's link finds its function. Only
 * functions one of the account's mobiles is still a member of and may open: a co-host taken off
 * one no longer reads its guests' answers.
 */
@Injectable()
class ContactInvitations extends ContactHistory {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async of(contactId: string, phones: readonly string[]): Promise<ContactInvitation[]> {
    if (phones.length === 0) {
      return [];
    }

    const rows = await this.prisma.household.findMany({
      where: {
        contactId,
        removedAt: null,
        occasion: {
          members: { some: { phone: { in: [...phones] }, removedAt: null } },
          ...OPEN_TO_FAMILY,
        },
      },
      select: {
        invited: true,
        rsvpCount: true,
        occasion: { select: { id: true, kind: true, title: true, date: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.flatMap(({ invited, rsvpCount, occasion }) =>
      occasion
        ? [
            {
              occasionId: occasion.id,
              kind: occasion.kind,
              title: occasion.title,
              date: occasion.date?.toISOString().slice(0, 10) ?? null,
              status: occasion.status,
              invited,
              coming: rsvpCount,
            },
          ]
        : [],
    );
  }
}

/** Hands the adapter to `contacts`, which can't import this module, through Nest's global scope. */
@Global()
@Module({
  providers: [{ provide: ContactHistory, useClass: ContactInvitations }],
  exports: [ContactHistory],
})
export class ContactInvitationsModule {}
