import type { LookupContact } from '@mela/contracts';
import type { Prisma } from '@mela/db';

/**
 * A buyer's orders across every organisation, by what they proved: their address, or a number
 * only where it was proved at checkout (decision 455). A number typed without a code may be a
 * stranger's, so it never opens, exports or erases an order. `order_verified_phone_idx` and
 * `order_buyer_email_idx` serve these, because the routes that ask are public.
 */
export function buyerOrdersWhere(contact: LookupContact): Prisma.OrderWhereInput {
  return 'email' in contact
    ? { email: contact.email }
    : { phone: contact.phone, phoneVerifiedAt: { not: null } };
}
