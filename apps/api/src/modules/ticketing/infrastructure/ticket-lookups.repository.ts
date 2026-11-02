import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../core/database/prisma.service.js';

export const MAX_LOOKUP_ATTEMPTS = 5;

type NewLookup = { emailHash: string; codeHash: string; expiresAt: Date; createdAt: Date };

@Injectable()
export class TicketLookupsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(emailHash: string) {
    return this.prisma.ticketLookup.findUnique({ where: { emailHash } });
  }

  /** One live code per address, so a new one replaces the last and its used attempts. */
  async replace(lookup: NewLookup): Promise<void> {
    await this.prisma.ticketLookup.upsert({
      where: { emailHash: lookup.emailHash },
      create: lookup,
      update: { ...lookup, attempts: 0 },
    });
  }

  /** Counted before the code is compared, so parallel guesses can't share one attempt. */
  async spendAttempt(emailHash: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.ticketLookup.updateMany({
      where: { emailHash, expiresAt: { gt: now }, attempts: { lt: MAX_LOOKUP_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });

    return count > 0;
  }

  /** False if something else used it first, because a code works once. */
  async consume(id: string): Promise<boolean> {
    const { count } = await this.prisma.ticketLookup.deleteMany({ where: { id } });

    return count > 0;
  }

  async remove(emailHash: string): Promise<void> {
    await this.prisma.ticketLookup.deleteMany({ where: { emailHash } });
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.prisma.ticketLookup.deleteMany({ where: { expiresAt: { lte: now } } });
  }
}
