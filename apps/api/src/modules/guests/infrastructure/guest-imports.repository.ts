import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';

export type NewGuestImport = Omit<Prisma.GuestImportUncheckedCreateInput, 'id' | 'createdAt'>;

@Injectable()
export class GuestImportsRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  /** A confirm that already ran, so repeating it returns the same result. */
  find(eventId: string, clientKey: string) {
    return this.prisma.client.guestImport.findFirst({ where: { eventId, clientKey } });
  }

  /** Inside the import's transaction, so its row and its guests can't disagree. */
  create(transaction: Prisma.TransactionClient, data: NewGuestImport) {
    return transaction.guestImport.create({ data });
  }
}
