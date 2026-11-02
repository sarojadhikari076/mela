import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';

const SEARCH_LIMIT = 20;

export const LIVE_ADMISSION = { result: 'ADMITTED', voidedAt: null } as const;

const WITH_DOOR_DETAILS = {
  order: { select: { code: true, firstName: true, lastName: true } },
  item: { select: { choiceNames: true } },
  event: { select: { name: true } },
  scans: { where: LIVE_ADMISSION, orderBy: { scannedAt: 'asc' }, take: 1 },
} satisfies Prisma.IssuedTicketInclude;

const insensitive = (word: string) => ({ contains: word, mode: 'insensitive' as const });

/** Always through the tenant client, so a ticket from another organisation can't be seen. */
@Injectable()
export class ScansRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  findTicket(id: string) {
    return this.prisma.client.issuedTicket.findFirst({
      where: { id },
      include: WITH_DOOR_DETAILS,
    });
  }

  firstOccurrence(eventId: string) {
    return this.prisma.client.occurrence.findFirst({
      where: { eventId },
      orderBy: { startsAt: 'asc' },
    });
  }

  search(eventId: string, q: string) {
    const words = q.split(/\s+/).filter(Boolean);

    return this.prisma.client.issuedTicket.findMany({
      where: {
        eventId,
        AND: words.map((word) => ({
          OR: [
            { manualCode: insensitive(word) },
            { attendeeName: insensitive(word) },
            { attendeeEmail: insensitive(word) },
            {
              order: {
                OR: [
                  { code: insensitive(word) },
                  { firstName: insensitive(word) },
                  { lastName: insensitive(word) },
                  { email: insensitive(word) },
                ],
              },
            },
          ],
        })),
      },
      include: WITH_DOOR_DETAILS,
      orderBy: { id: 'asc' },
      take: SEARCH_LIMIT,
    });
  }

  async stats(eventId: string) {
    const [admitted, total] = await Promise.all([
      this.prisma.client.scan.count({ where: { eventId, ...LIVE_ADMISSION } }),
      this.prisma.client.issuedTicket.count({ where: { eventId, status: 'VALID' } }),
    ]);

    return { admitted, total };
  }
}
