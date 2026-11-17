import { Injectable } from '@nestjs/common';

import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

/**
 * What a family has paid towards a booking, in minor units, read in the caller's transaction
 * (doc 22, P1e). A family may pay an advance before accepting the quote, so acceptance asks this
 * before it confirms. Payments are P1f's (palace-money), which provides the real one; until then
 * nothing has been paid (decision 702).
 */
export abstract class PaidSoFar {
  abstract paidFor(transaction: TenantTransaction, bookingId: string): Promise<number>;
}

@Injectable()
export class NothingPaidYet extends PaidSoFar {
  paidFor(): Promise<number> {
    return Promise.resolve(0);
  }
}
