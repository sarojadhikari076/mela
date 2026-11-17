import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

/**
 * What a family has paid towards a booking, in minor units, read in the caller's transaction
 * (doc 22, P1e). A family may pay an advance before accepting the quote, so acceptance asks this
 * before it confirms. P1f's `SeenPaymentsPaidSoFar` provides it: the money a cashier has seen
 * arrive (decisions 702 and 727).
 */
export abstract class PaidSoFar {
  abstract paidFor(transaction: TenantTransaction, bookingId: string): Promise<number>;
}
