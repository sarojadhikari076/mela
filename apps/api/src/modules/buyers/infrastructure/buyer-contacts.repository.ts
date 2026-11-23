import type { LookupContact } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { contactValue } from '../../ticketing/index.js';

export type BuyerContactRow = {
  id: string;
  kind: 'EMAIL' | 'PHONE';
  value: string;
  provedAt: Date;
};

/** The contacts a buyer account proved (ADR 0012, decision 1033), one account holding each. */
@Injectable()
export class BuyerContactsRepository {
  constructor(private readonly prisma: PrismaService) {}

  listFor(userId: string): Promise<BuyerContactRow[]> {
    return this.prisma.buyerContact.findMany({
      where: { userId },
      select: { id: true, kind: true, value: true, provedAt: true },
      orderBy: { provedAt: 'asc' },
    });
  }

  /**
   * The contact, proved now, on this account. One another account held moves here: only the person
   * holding the address or the mobile now could have typed its code.
   */
  async prove(userId: string, contact: LookupContact, provedAt: Date): Promise<void> {
    const kind = 'email' in contact ? 'EMAIL' : 'PHONE';
    const value = contactValue(contact);

    await this.prisma.buyerContact.upsert({
      where: { kind_value: { kind, value } },
      create: { userId, kind, value, provedAt },
      update: { userId, provedAt },
    });
  }

  /** Whether one of this account's own contacts went; another account's is never touched. */
  async remove(userId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.buyerContact.deleteMany({ where: { id, userId } });

    return count > 0;
  }
}
