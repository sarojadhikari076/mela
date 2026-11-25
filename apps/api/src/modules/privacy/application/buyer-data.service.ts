import {
  DEFAULT_LANGUAGE,
  lookupContactOf,
  type AccountDataExport,
  type BuyerDataExport,
  type LookupContact,
  type RequestBuyerData,
  type VerifyBuyerData,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { Clock } from '#core/time/clock.js';

import { GiftsPrivacy } from '../../gifts/index.js';
import { LookupCodeVerifier, LookupContacts } from '../../ticketing/index.js';
import { BUYER_DATA_REQUESTED_TOPIC } from '../domain/privacy-topics.js';
import { BuyerDataRepository } from '../infrastructure/buyer-data.repository.js';

/** Each attendee's answers, as they were given. Defensive, because the column is free-form JSON. */
function attendeesOf(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null,
  );
}

type ReportRow = Awaited<ReturnType<BuyerDataRepository['reportsFor']>>[number];

/** A report as the download lists it: the reporter's words and the team's public replies. */
function exportedReport(report: ReportRow): BuyerDataExport['reports'][number] {
  return {
    reference: report.reference,
    kind: report.kind,
    status: report.status,
    createdAt: report.createdAt.toISOString(),
    eventName: report.event.name,
    reporterName: report.reporterName,
    reporterEmail: report.reporterEmail,
    reporterPhone: report.reporterPhone,
    summary: report.summary,
    details: report.details,
    item: report.item,
    location: report.location,
    happenedWhen: report.happenedWhen,
    messages: report.messages.map((message) => ({
      authorName: message.authorName,
      body: message.body,
      createdAt: message.createdAt.toISOString(),
    })),
  };
}

/**
 * The UK GDPR right of access, self-service (doc 09). A buyer has no account, so the address or
 * the number is proved with a code, exactly as finding their tickets is (decision 455).
 */
@Injectable()
export class BuyerDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: LookupCodeVerifier,
    private readonly contacts: LookupContacts,
    private readonly buyer: BuyerDataRepository,
    private readonly gifts: GiftsPrivacy,
    private readonly clock: Clock,
  ) {}

  /**
   * Answers the same for every contact and for either purpose, so nobody can test who has bought
   * what. Which code is sent, and whether anything is sent at all, is the handler's.
   */
  async request(body: RequestBuyerData): Promise<void> {
    const contact = this.contacts.readReachable(lookupContactOf(body));
    const { purpose, language = DEFAULT_LANGUAGE } = body;

    await this.prisma.$transaction((transaction) =>
      writeOutboxEvent(transaction, BUYER_DATA_REQUESTED_TOPIC, { ...contact, purpose, language }),
    );
  }

  async exportFor(body: VerifyBuyerData): Promise<BuyerDataExport> {
    const contact = this.contacts.read(lookupContactOf(body));

    await this.codes.spend(contact, body.code, 'privacy');

    return this.exportOf(contact);
  }

  /**
   * A buyer account's own copy (decision 1048): My data's download for each contact it proved, as
   * each one's code would open it, the reports made from the account itself, and the households it
   * keeps to invite (decision 1126).
   */
  async exportForAccount(
    userId: string,
    contacts: readonly LookupContact[],
  ): Promise<AccountDataExport> {
    const [account, exports, reports, addressBook] = await Promise.all([
      this.buyer.accountById(userId),
      Promise.all(contacts.map((contact) => this.exportOf(contact))),
      this.buyer.reportsOfAccount(userId),
      this.buyer.addressBookOf(userId),
    ]);

    return {
      requestedAt: this.clock.now().toISOString(),
      account: {
        name: account?.name ?? '',
        createdAt: (account?.createdAt ?? this.clock.now()).toISOString(),
      },
      contacts: exports,
      reports: reports.map(exportedReport),
      addressBook: addressBook.map(({ createdAt, ...contact }) => ({
        ...contact,
        createdAt: createdAt.toISOString(),
      })),
    };
  }

  /** Everything one proved contact reaches, which only a spent code or a session may ask for. */
  private async exportOf(contact: LookupContact): Promise<BuyerDataExport> {
    const [orders, reports, account, complaints, bookings, vendorInterest, occasions] =
      await Promise.all([
        this.buyer.ordersFor(contact),
        this.buyer.reportsFor(contact),
        this.buyer.accountFor(contact),
        this.buyer.complaintsFor(contact),
        this.buyer.bookingsFor(contact),
        this.buyer.vendorInterestFor(contact),
        this.buyer.occasionsFor(contact),
      ]);
    const gifts = await this.gifts.exportFor(
      bookings.map(({ id }) => id),
      'phone' in contact ? contact.phone : null,
    );

    return {
      email: 'email' in contact ? contact.email : null,
      phone: 'phone' in contact ? contact.phone : null,
      requestedAt: this.clock.now().toISOString(),
      account: account && { name: account.name, createdAt: account.createdAt.toISOString() },
      orders: orders.map((order) => ({
        code: order.code,
        status: order.status,
        placedAt: order.paidAt.toISOString(),
        eventName: order.event.name,
        organizationName: order.event.organization.name,
        currency: order.currency,
        totalMinor: order.totalMinor,
        firstName: order.firstName,
        lastName: order.lastName,
        email: order.email,
        phone: order.phone,
        items: order.items.map((item) => ({
          name: item.nameSnapshot,
          quantity: item.quantity,
          unitPriceMinor: item.unitPriceMinor,
          attendees: attendeesOf(item.attendees),
        })),
        answers: order.answers,
        tickets: order.tickets,
      })),
      reports: reports.map(exportedReport),
      complaints: complaints.map((complaint) => ({
        ...complaint,
        createdAt: complaint.createdAt.toISOString(),
        replies: complaint.replies.map((reply) => ({
          ...reply,
          createdAt: reply.createdAt.toISOString(),
        })),
      })),
      bookings: bookings.map((booking) => ({
        venueName: booking.organization.name,
        familyName: booking.familyName,
        phone: booking.familyPhone,
        occasion: booking.occasion,
        status: booking.status,
        date: booking.date?.toISOString().slice(0, 10) ?? null,
        guests: booking.guests,
        notes: booking.notes,
        createdAt: booking.createdAt.toISOString(),
        payments: booking.payments.map((payment) => ({
          payer: payment.payer,
          amountMinor: payment.amountMinor,
          currency: payment.currency.trim(),
          method: payment.method,
          receivedAt: payment.confirmedAt?.toISOString() ?? null,
        })),
        gifts: gifts.received
          .filter(({ bookingId }) => bookingId === booking.id)
          .map(({ giver, method, amountMinor, note, writtenAt, struck }) => ({
            giver,
            method,
            amountMinor,
            note,
            writtenAt,
            struck,
          })),
      })),
      givenGifts: gifts.given,
      vendorInterest: vendorInterest.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
      occasions: occasions.map(exportedOccasion),
    };
  }
}

/** A `@db.Date` as the calendar day it holds. */
function dayOf(date: Date | null): string | null {
  return date === null ? null : date.toISOString().slice(0, 10);
}

type ExportedOccasionRow = Awaited<ReturnType<BuyerDataRepository['occasionsFor']>>[number];

/**
 * A function the number belongs to, as its export writes it (K1.1 to K1.6). Its contents are the
 * family's, so only a live host's export carries them; a co-host, or a member the host removed,
 * gets that they were on it, and what it was (decision 1113).
 */
function exportedOccasion(row: ExportedOccasionRow) {
  const { role, removedAt, occasion } = row;
  const whatItIs = {
    role,
    kind: occasion.kind,
    title: occasion.title,
    status: occasion.status,
    date: dayOf(occasion.date),
    createdAt: occasion.createdAt.toISOString(),
  };

  if (role !== 'HOST' || removedAt !== null) {
    return {
      ...whatItIs,
      guestEstimate: null,
      budgetMinor: null,
      ceremonies: [],
      tasks: [],
      vendors: [],
    };
  }

  return { ...whatItIs, ...contentsOf(occasion) };
}

/** What a host wrote on the function: its size, ceremonies, plan and vendors. */
function contentsOf(occasion: ExportedOccasionRow['occasion']) {
  return {
    guestEstimate: occasion.guestEstimate,
    budgetMinor: occasion.budgetMinor === null ? null : Number(occasion.budgetMinor),
    ceremonies: occasion.ceremonies.map(({ kind, name, date }) => ({
      kind,
      name,
      date: dayOf(date),
    })),
    tasks: occasion.tasks.map(({ key, title, doneAt }) => ({ key, title, done: doneAt !== null })),
    vendors: occasion.vendors.map(({ agreedMinor, payments, ...vendor }) => ({
      ...vendor,
      agreedMinor: agreedMinor === null ? null : Number(agreedMinor),
      paidMinor: payments.reduce((total, { amountMinor }) => total + Number(amountMinor), 0),
    })),
  };
}
