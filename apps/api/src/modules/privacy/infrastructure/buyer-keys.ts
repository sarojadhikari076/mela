import type { LookupContact } from '@mela/contracts';
import type { Prisma } from '@mela/db';

import { buyerOrdersWhere } from '../../orders/index.js';

/**
 * Where a person's data is, by what they proved (decision 455). An address reaches everything
 * written with it. A number reaches only the orders and checkouts it was proved on with a code: a
 * report's phone and an unproved number were typed by someone, maybe not its owner, so they are
 * never a key to anyone's record.
 */
export type BuyerKeys = {
  orders: Prisma.OrderWhereInput;
  checkouts: Prisma.CheckoutWhereInput;
  /** Null for a number, which reports never prove. */
  reports: Prisma.IssueWhereInput | null;
  /** Complaints made to Mela itself, by the address or number given on the form. */
  complaints: Prisma.ComplaintWhereInput;
  /** The sign-in account an address may have. A number has none. */
  accountEmail: string | null;
};

export function buyerKeysOf(contact: LookupContact): BuyerKeys {
  if ('email' in contact) {
    return {
      orders: buyerOrdersWhere(contact),
      checkouts: { email: contact.email },
      reports: { reporterEmail: contact.email },
      complaints: { email: contact.email },
      accountEmail: contact.email,
    };
  }

  return {
    orders: buyerOrdersWhere(contact),
    checkouts: { phone: contact.phone, phoneVerifiedAt: { not: null } },
    reports: null,
    complaints: { phone: contact.phone },
    accountEmail: null,
  };
}
