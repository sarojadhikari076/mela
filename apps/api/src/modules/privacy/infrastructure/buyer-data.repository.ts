import type { LookupContact } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { accountReportKeys, buyerKeysOf } from './buyer-keys.js';

/**
 * A person is not a tenant, so these reads cross organisations on purpose and use the raw client,
 * as `OrdersRepository.listForBuyer` does. Every one is keyed on a contact the caller has already
 * proved with a code, through `buyerKeysOf`.
 */
@Injectable()
export class BuyerDataRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Orders the contact bought, with everything hanging off them that holds a person's words. */
  ordersFor(contact: LookupContact) {
    return this.prisma.order.findMany({
      where: buyerKeysOf(contact).orders,
      select: {
        code: true,
        status: true,
        paidAt: true,
        currency: true,
        totalMinor: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        event: { select: { name: true, organization: { select: { name: true } } } },
        items: {
          select: { nameSnapshot: true, quantity: true, unitPriceMinor: true, attendees: true },
          orderBy: { nameSnapshot: 'asc' },
        },
        answers: {
          select: { question: true, answer: true, isSensitive: true },
          orderBy: { createdAt: 'asc' },
        },
        tickets: {
          select: { name: true, attendeeName: true, attendeeEmail: true, status: true },
          orderBy: { position: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Reports the address raised. Internal messages are left out: an organiser's private notes are
   * the organiser's, and the reporter was never shown them (doc 09). A number reaches none.
   */
  reportsFor(contact: LookupContact) {
    return this.reportsWhere(buyerKeysOf(contact).reports);
  }

  /** The reports an account made signed in, which none of its contacts may reach (1049). */
  reportsOfAccount(userId: string) {
    return this.reportsWhere(accountReportKeys(userId).reports);
  }

  /** The account's address book, in its own copy (decision 1126). */
  addressBookOf(userId: string) {
    return this.prisma.contact.findMany({
      where: { userId },
      select: { name: true, invited: true, phone: true, email: true, tags: true, createdAt: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  /** The account's name and when it was made, for its own copy (decision 1048). */
  accountById(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, createdAt: true },
    });
  }

  private async reportsWhere(where: Prisma.IssueWhereInput | null) {
    if (where === null) {
      return [];
    }

    return this.prisma.issue.findMany({
      where,
      select: {
        reference: true,
        kind: true,
        status: true,
        createdAt: true,
        summary: true,
        details: true,
        item: true,
        location: true,
        happenedWhen: true,
        reporterName: true,
        reporterEmail: true,
        reporterPhone: true,
        event: { select: { name: true } },
        messages: {
          where: { isInternal: false },
          select: { authorName: true, body: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Complaints the address made to Mela, with what Mela wrote back (decision 805). */
  async complaintsFor(contact: LookupContact) {
    const where = buyerKeysOf(contact).complaints;

    if (where === null) {
      return [];
    }

    return this.prisma.complaint.findMany({
      where,
      select: {
        reference: true,
        category: true,
        status: true,
        createdAt: true,
        name: true,
        email: true,
        phone: true,
        orderCode: true,
        message: true,
        replies: {
          select: { authorName: true, body: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** A palace family's bookings, with the venue and what they paid (decision 801). */
  async bookingsFor(contact: LookupContact) {
    const where = buyerKeysOf(contact).bookings;

    if (where === null) {
      return [];
    }

    return this.prisma.booking.findMany({
      where,
      select: {
        id: true,
        familyName: true,
        familyPhone: true,
        occasion: true,
        status: true,
        date: true,
        guests: true,
        notes: true,
        createdAt: true,
        organization: { select: { name: true } },
        payments: {
          where: { status: 'CONFIRMED' },
          select: {
            payer: true,
            amountMinor: true,
            currency: true,
            method: true,
            confirmedAt: true,
          },
          orderBy: { confirmedAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** The vendor waitlist's row for the contact, if it joined (decision 1104). */
  async vendorInterestFor(contact: LookupContact) {
    const where = buyerKeysOf(contact).vendorInterest;

    if (where === null) {
      return [];
    }

    return this.prisma.vendorInterest.findMany({
      where,
      select: {
        name: true,
        business: true,
        phone: true,
        email: true,
        categories: true,
        area: true,
        town: true,
        link: true,
        note: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** The functions the number belongs to, with who it is on each (ADR 0013). */
  async occasionsFor(contact: LookupContact) {
    const where = buyerKeysOf(contact).occasionMembers;

    if (where === null) {
      return [];
    }

    return this.prisma.occasionMember.findMany({
      where,
      select: {
        role: true,
        removedAt: true,
        occasion: {
          select: {
            kind: true,
            title: true,
            status: true,
            date: true,
            guestEstimate: true,
            budgetMinor: true,
            createdAt: true,
            ceremonies: {
              select: { kind: true, name: true, date: true },
              orderBy: { position: 'asc' },
            },
            tasks: {
              select: { key: true, title: true, doneAt: true },
              orderBy: { position: 'asc' },
            },
            vendors: {
              select: {
                category: true,
                name: true,
                phone: true,
                agreedMinor: true,
                payments: { select: { amountMinor: true } },
              },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Whether the contact is known at all. Checked before a code is sent, so this cannot be used to
   * fill a stranger's inbox or text a stranger, and an unknown contact is told nothing either way.
   */
  async isKnown(contact: LookupContact): Promise<boolean> {
    const keys = buyerKeysOf(contact);
    const id = { id: true } as const;
    const found = await Promise.all([
      this.prisma.order.findFirst({ where: keys.orders, select: id }),
      // A checkout nobody finished still holds what they typed, which erasure takes too.
      this.prisma.checkout.findFirst({ where: keys.checkouts, select: id }),
      keys.reports && this.prisma.issue.findFirst({ where: keys.reports, select: id }),
      keys.accountEmail &&
        this.prisma.user.findUnique({ where: { email: keys.accountEmail }, select: id }),
      keys.bookings && this.prisma.booking.findFirst({ where: keys.bookings, select: id }),
      // A complaint is in the export and erasure too (decision 805), so its maker is known.
      keys.complaints && this.prisma.complaint.findFirst({ where: keys.complaints, select: id }),
      // So is a vendor's waitlist row (decision 1104), and a function's member (ADR 0013).
      keys.vendorInterest &&
        this.prisma.vendorInterest.findFirst({ where: keys.vendorInterest, select: id }),
      keys.occasionMembers &&
        this.prisma.occasionMember.findFirst({ where: keys.occasionMembers, select: id }),
    ]);

    return found.some(Boolean);
  }

  /** Most buyers have no account, so this is usually null, and always for a number. */
  accountFor(contact: LookupContact) {
    const email = buyerKeysOf(contact).accountEmail;

    return email === null
      ? null
      : this.prisma.user.findUnique({ where: { email }, select: { name: true, createdAt: true } });
  }
}
