import type { LookupContact } from '@mela/contracts';
import type { Prisma } from '@mela/db';

import { buyerOrdersWhere } from '../../orders/index.js';

/**
 * Where a person's data is, by what they proved (decision 455). An address reaches everything
 * written with it, and an order by the address it was placed with (decision 806). A number reaches only the orders and checkouts it was proved on with a code: a
 * report's phone and an unproved number were typed by someone, maybe not its owner, so they are
 * never a key to anyone's record.
 */
export type BuyerKeys = {
  orders: Prisma.OrderWhereInput;
  checkouts: Prisma.CheckoutWhereInput;
  /** Null for a number, which reports never prove. */
  reports: Prisma.IssueWhereInput | null;
  /**
   * Complaints made to Mela itself, by the address given on the form, which Mela's replies went to.
   * Null for a number: the form's phone is typed, never proved, so it is no key (decision 805).
   */
  complaints: Prisma.ComplaintWhereInput | null;
  /** The sign-in account an address may have. A number has none. */
  accountEmail: string | null;
  /**
   * A palace family's bookings, by the number they proved when accepting a quote (decision 801).
   * Null for an address, which bookings don't carry. A number staff only typed reaches nothing.
   */
  bookings: Prisma.BookingWhereInput | null;
  /**
   * The vendor waitlist's row (decision 1104), by the number or address on it. Unlike a report's
   * typed number, a waitlist row exists only for its number, which is the one Mela will call: its
   * owner, once proved, sees and erases what Mela holds against it.
   */
  vendorInterest: Prisma.VendorInterestWhereInput | null;
  /**
   * The functions a number belongs to that no palace booking stands behind (ADR 0013, decision
   * 1113): their members proved their numbers or were added by a proved host. A booking's own
   * function mirrors a number the venue typed, which is a key only as `bookings` says. Null for an
   * address, which no member row carries.
   */
  occasionMembers: Prisma.OccasionMemberWhereInput | null;
};

export function buyerKeysOf(contact: LookupContact): BuyerKeys {
  if ('email' in contact) {
    return {
      // The address it was placed with, which staff can't change, unlike `email` (decision 806).
      orders: { givenEmail: contact.email },
      checkouts: { email: contact.email },
      reports: { reporterEmail: contact.email },
      complaints: { email: contact.email },
      accountEmail: contact.email,
      bookings: null,
      vendorInterest: { email: contact.email },
      occasionMembers: null,
    };
  }

  return {
    orders: buyerOrdersWhere(contact),
    checkouts: { phone: contact.phone, phoneVerifiedAt: { not: null } },
    reports: null,
    complaints: null,
    accountEmail: null,
    bookings: { familyPhone: contact.phone, phoneVerifiedAt: { not: null } },
    vendorInterest: { phone: contact.phone },
    occasionMembers: { phone: contact.phone, occasion: { bookings: { none: {} } } },
  };
}

/** Matches no row: a key for something this person can't have. */
const NOTHING = { id: { in: [] } };

/**
 * The reports an account made signed in (decision 1049), which no contact of theirs may reach:
 * a phone-only account's report carries an address it never proved. Nothing else is keyed on the
 * account, as everything it bought it reaches through its contacts.
 */
export function accountReportKeys(userId: string): BuyerKeys {
  return {
    orders: NOTHING,
    checkouts: NOTHING,
    reports: { reporterUserId: userId },
    complaints: null,
    accountEmail: null,
    bookings: null,
    vendorInterest: null,
    occasionMembers: null,
  };
}
