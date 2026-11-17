import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/**
 * The venue's name and currency, which a receipt and a reminder copy (decision 723). Its
 * organisation's, read from the `organizations` module's table, as `module-tables.spec.ts`
 * declares; the cashier's name comes from who is acting.
 */
@Injectable()
export class ReceiptNamesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async venue(organizationId: string): Promise<{ name: string; currency: string }> {
    const { name, currency } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { name: true, currency: true },
    });

    return { name, currency: currency.trim() };
  }
}
