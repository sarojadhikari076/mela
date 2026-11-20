import { Injectable } from '@nestjs/common';

import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

/**
 * Makes an order's ticket a household's pass (doc 22, P2c; decision 930): how many it admits,
 * which a scan's `people` is then held within. `ticketing` owns the ticket, so `hosts` asks here
 * rather than writing it. The database refuses a number below what an admission already let in.
 */
@Injectable()
export class PassAdmits {
  constructor(private readonly prisma: TenantPrismaService) {}

  async set(orderId: string, admits: number): Promise<void> {
    await this.prisma.client.issuedTicket.updateMany({ where: { orderId }, data: { admits } });
  }
}
