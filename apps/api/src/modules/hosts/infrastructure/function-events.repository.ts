import { Injectable } from '@nestjs/common';

import { OccasionPrismaService } from '#core/occasion-scope/occasion-prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

export type FunctionEventRow = { eventId: string; ticketTypeId: string };

/**
 * A function's private event, which its passes are issued on (P2c, decision 931), owned by
 * `hosts`: the function's own row, read by the occasion client (decision 1120), naming an event in
 * the organisation that runs its door.
 */
@Injectable()
export class FunctionEventsRepository {
  constructor(
    private readonly prisma: OccasionPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /** The function's event, once made. */
  find(): Promise<FunctionEventRow | null> {
    return this.prisma.client.functionEvent.findFirst({
      select: { eventId: true, ticketTypeId: true },
    });
  }

  /**
   * Names the function's event once, beside its booking if it has one. Two requests making one at
   * the same moment both try; the first row stands and the other is told whose event won.
   */
  async claim(bookingId: string | null, made: FunctionEventRow): Promise<FunctionEventRow> {
    await this.prisma.client.functionEvent.createManyAndReturn({
      data: [{ organizationId: this.tenant.organizationId, bookingId, ...made }],
      skipDuplicates: true,
    });

    return (await this.find()) ?? made;
  }
}
