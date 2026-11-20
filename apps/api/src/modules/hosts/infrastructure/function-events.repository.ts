import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

export type FunctionEventRow = { eventId: string; ticketTypeId: string };

/** A confirmed booking's function as its private event (P2c, decision 931), owned by `hosts`. */
@Injectable()
export class FunctionEventsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  find(bookingId: string): Promise<FunctionEventRow | null> {
    return this.prisma.client.functionEvent.findFirst({
      where: { bookingId },
      select: { eventId: true, ticketTypeId: true },
    });
  }

  /**
   * Names the booking's event once. Two requests making one at the same moment both try; the
   * first row stands and the other is told whose event won.
   */
  async claim(bookingId: string, made: FunctionEventRow): Promise<FunctionEventRow> {
    await this.prisma.client.functionEvent.createManyAndReturn({
      data: [{ organizationId: this.tenant.organizationId, bookingId, ...made }],
      skipDuplicates: true,
    });

    return (await this.find(bookingId)) ?? made;
  }
}
