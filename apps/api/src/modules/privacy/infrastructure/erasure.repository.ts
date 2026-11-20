import type { ErasureResult, LookupContact } from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { spellingsOf } from '#core/sms/phone-numbers.js';

import { GiftsPrivacy } from '../../gifts/index.js';
import { ERASED_NAME, scrubText } from '../domain/erasure.js';

import { eraseBookings } from './booking-erasure.js';
import { buyerKeysOf, type BuyerKeys } from './buyer-keys.js';
import { eraseComplaints } from './complaint-erasure.js';
import type { ErasureWrite, ScrubTerm } from './erasure-write.js';

export type { ScrubTerm } from './erasure-write.js';

/**
 * Erasure is rare and its code is spent before it starts, so it is given longer than Prisma's five
 * seconds. The writes are a statement per table, not per row, so it rarely needs much of it.
 */
const ERASURE_TRANSACTION = { timeout: 30_000 };
/** Timeline entries rewritten per statement, well inside Postgres's limit on parameters. */
const REWRITE_CHUNK = 500;

type TimelineEntry = { id: string; actorName: string; data: Prisma.JsonValue };

/** What a person's free text may name them by, read before anything is changed. */
export type Identifiers = {
  /** Every address on their rows, which become the pseudonym's. */
  emails: string[];
  /** Names and every spelling of their numbers, which become `ERASED_NAME`. */
  others: string[];
};

/**
 * The empty address fields an erased order and checkout are left with. A number goes with its
 * proof, so nothing erased can be found by a number again.
 */
const NO_ADDRESS = {
  phone: '',
  phoneVerifiedAt: null,
  addressLine1: '',
  addressLine2: '',
  city: '',
  postcode: '',
  country: '',
} as const;

/** `data` on an order's timeline is `Record<string, string>` by contract, so this is total. */
function scrubData(data: Prisma.JsonValue, terms: readonly ScrubTerm[]): Prisma.InputJsonObject {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      typeof value === 'string' ? scrubText(value, terms) : value,
    ]),
  );
}

/**
 * The UK GDPR right to erasure (doc 09). A person is not a tenant, so like `BuyerDataRepository`
 * these writes cross organisations on purpose and use the raw client. Every one is keyed on a
 * contact the caller has already proved with a code, through `buyerKeysOf` (decision 455).
 *
 * Nothing is deleted that the money depends on: an order keeps its code, its totals, its fees and
 * its payment, and loses the person. What goes is the identity — the name, address, phone, the
 * answers given at checkout, who each ticket was for — and anywhere those were written down again.
 */
@Injectable()
export class ErasureRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gifts: GiftsPrivacy,
  ) {}

  /**
   * Every spelling of this person that free text might hold, read before anything is changed. The
   * names and numbers come from their own rows, because that is where they typed them; a number
   * is also looked for as people write it at home, `07400 123456` as well as `+447400123456`.
   */
  async identifiersFor(contact: LookupContact): Promise<Identifiers> {
    const keys = buyerKeysOf(contact);
    const person = { firstName: true, lastName: true, phone: true, email: true } as const;
    const [orders, checkouts, issues] = await Promise.all([
      this.prisma.order.findMany({ where: keys.orders, select: person }),
      this.prisma.checkout.findMany({ where: keys.checkouts, select: person }),
      keys.reports === null
        ? []
        : this.prisma.issue.findMany({
            where: keys.reports,
            select: { reporterName: true, reporterPhone: true },
          }),
    ]);

    const emails = new Set('email' in contact ? [contact.email] : []);
    const others = new Set<string>();
    const addPhone = (phone: string) => {
      for (const spelling of phone === '' ? [] : spellingsOf(phone)) {
        others.add(spelling);
      }
    };

    for (const { firstName, lastName, phone, email } of [...orders, ...checkouts]) {
      // The full name first, so "Ada Byron" is replaced once rather than as two separate words.
      others.add(`${firstName} ${lastName}`.trim());
      others.add(firstName);
      others.add(lastName);
      addPhone(phone);
      emails.add(email);
    }

    for (const { reporterName, reporterPhone } of issues) {
      others.add(reporterName);
      addPhone(reporterPhone);
    }

    others.delete('');
    emails.delete('');

    // Longest first, so a full name is taken out before either half of it is.
    const byLength = (a: string, b: string) => b.length - a.length;

    return { emails: [...emails].sort(byLength), others: [...others].sort(byLength) };
  }

  /**
   * One transaction, because a half-erased person is worse than either end of it: the rows that
   * still name them would have no copy of their data left to explain why.
   */
  erase(contact: LookupContact, write: ErasureWrite): Promise<ErasureResult> {
    const keys = buyerKeysOf(contact);

    return this.prisma.$transaction(async (transaction) => {
      const [orders, tickets, answers] = await this.eraseOrders(transaction, keys, write);
      const checkouts = await this.eraseCheckouts(transaction, keys, write);
      const reports = await this.eraseReports(transaction, keys, write);

      await eraseComplaints(transaction, keys.complaints, write);
      // The ledger first, while the bookings still carry the number that finds them (decision 957).
      const gifts = await this.gifts.eraseFor(
        transaction,
        keys.bookings === null
          ? []
          : (
              await transaction.booking.findMany({ where: keys.bookings, select: { id: true } })
            ).map(({ id }) => id),
        'phone' in contact ? contact.phone : null,
      );
      const bookings = await eraseBookings(transaction, keys.bookings, write);
      const account = await this.eraseAccount(transaction, keys);

      return {
        erasedAt: write.now.toISOString(),
        orders,
        tickets,
        answers,
        checkouts,
        reports,
        bookings,
        gifts,
        account,
      };
    }, ERASURE_TRANSACTION);
  }

  /**
   * The order keeps everything the money needs. Its answers go outright — they are nobody's
   * record but the buyer's — and its timeline keeps what happened while losing who it happened to.
   */
  private async eraseOrders(
    transaction: Prisma.TransactionClient,
    keys: BuyerKeys,
    { pseudonym, terms, now }: ErasureWrite,
  ): Promise<[number, number, number]> {
    const orders = await transaction.order.findMany({
      where: keys.orders,
      select: { id: true, organizationId: true, guestNote: true },
    });

    if (orders.length === 0) {
      return [0, 0, 0];
    }

    const orderIds = orders.map(({ id }) => id);
    const orderId = { in: orderIds };
    const { count: answers } = await transaction.orderAnswer.deleteMany({ where: { orderId } });

    await transaction.orderItem.updateMany({ where: { orderId }, data: { attendees: [] } });

    // Empty means the buyer, who is now the pseudonym, so the door and the list still read right.
    const { count: tickets } = await transaction.issuedTicket.updateMany({
      where: { orderId },
      data: { attendeeName: '', attendeeEmail: '' },
    });

    const timeline = await transaction.orderEvent.findMany({
      where: { orderId },
      select: { id: true, actorName: true, data: true },
    });

    await this.rewriteTimeline(transaction, timeline, terms);
    await transaction.order.updateMany({
      where: { id: orderId },
      data: {
        firstName: pseudonym.firstName,
        lastName: pseudonym.lastName,
        email: pseudonym.email,
        givenEmail: pseudonym.email,
        ...NO_ADDRESS,
      },
    });

    // The organiser's own note about a guest, which is still about this person. Each differs.
    for (const { id, guestNote } of orders) {
      const scrubbed = scrubText(guestNote, terms);

      if (scrubbed !== guestNote) {
        await transaction.order.update({ where: { id }, data: { guestNote: scrubbed } });
      }
    }

    // So an organiser reading the timeline knows why the name changed, and when.
    await transaction.orderEvent.createMany({
      data: orders.map((order) => ({
        organizationId: order.organizationId,
        orderId: order.id,
        type: 'BUYER_DATA_ERASED',
        actorName: ERASED_NAME,
        data: {},
        occurredAt: now,
      })),
    });

    return [orders.length, tickets, answers];
  }

  /**
   * Only the entries that name them, a few hundred to a statement. A long-standing buyer's timeline
   * is thousands of entries, and one write each would be a network round trip apiece inside the
   * transaction. Decision 419.
   */
  private async rewriteTimeline(
    transaction: Prisma.TransactionClient,
    timeline: readonly TimelineEntry[],
    terms: readonly ScrubTerm[],
  ): Promise<void> {
    const changed = timeline.flatMap(({ id, actorName, data }) => {
      const scrubbed = { actorName: scrubText(actorName, terms), data: scrubData(data, terms) };

      return scrubbed.actorName === actorName &&
        JSON.stringify(scrubbed.data) === JSON.stringify(data)
        ? []
        : [{ id, ...scrubbed }];
    });

    for (let start = 0; start < changed.length; start += REWRITE_CHUNK) {
      const rows = changed
        .slice(start, start + REWRITE_CHUNK)
        .map(
          ({ id, actorName, data }) =>
            Prisma.sql`(${id}::uuid, ${actorName}, ${JSON.stringify(data)}::jsonb)`,
        );

      await transaction.$executeRaw`
        UPDATE order_event AS entry
        SET actor_name = source.actor_name, data = source.data
        FROM (VALUES ${Prisma.join(rows)}) AS source(id, actor_name, data)
        WHERE entry.id = source.id
      `;
    }
  }

  /**
   * A checkout nobody finished still holds what they typed, including health answers. The daily
   * retention job would clear these 30 days after they closed; an erasure cannot wait for that.
   */
  private async eraseCheckouts(
    transaction: Prisma.TransactionClient,
    keys: BuyerKeys,
    { pseudonym }: ErasureWrite,
  ): Promise<number> {
    const checkouts = await transaction.checkout.findMany({
      where: keys.checkouts,
      select: { id: true },
    });

    if (checkouts.length === 0) {
      return 0;
    }

    const checkoutId = { in: checkouts.map(({ id }) => id) };

    await transaction.checkoutItem.updateMany({
      where: { checkoutId },
      data: { answers: [], attendees: [] },
    });

    const { count } = await transaction.checkout.updateMany({
      where: { id: checkoutId },
      data: {
        firstName: pseudonym.firstName,
        lastName: pseudonym.lastName,
        email: pseudonym.email,
        ...NO_ADDRESS,
        orderAnswers: [],
        // The IP address the checkout was started from.
        clientAddress: '',
      },
    });

    return count;
  }

  /**
   * A report is two people's data at once: the reporter's, and the organiser's record of a coat
   * somebody is still looking for. So the identity goes and the record stays, with this person
   * scrubbed out of every line of it — including the team's own notes, which may name them.
   */
  private async eraseReports(
    transaction: Prisma.TransactionClient,
    keys: BuyerKeys,
    { pseudonym, terms }: ErasureWrite,
  ): Promise<number> {
    if (keys.reports === null) {
      return 0;
    }

    const issues = await transaction.issue.findMany({
      where: keys.reports,
      select: {
        id: true,
        summary: true,
        details: true,
        item: true,
        location: true,
        happenedWhen: true,
      },
    });

    for (const issue of issues) {
      await transaction.issue.update({
        where: { id: issue.id },
        data: {
          reporterName: pseudonym.name,
          reporterEmail: pseudonym.email,
          reporterPhone: '',
          summary: scrubText(issue.summary, terms),
          details: scrubText(issue.details, terms),
          item: scrubText(issue.item, terms),
          location: scrubText(issue.location, terms),
          happenedWhen: scrubText(issue.happenedWhen, terms),
          // Raising it invalidates the link the reporter was emailed (decision 266).
          linkVersion: { increment: 1 },
        },
      });
    }

    const messages = await transaction.issueMessage.findMany({
      where: { issueId: { in: issues.map(({ id }) => id) } },
      select: { id: true, authorType: true, authorName: true, body: true },
    });

    for (const message of messages) {
      const authorName =
        message.authorType === 'REPORTER' ? pseudonym.name : scrubText(message.authorName, terms);
      const body = scrubText(message.body, terms);

      // Most of a thread is the team's, and most of that never names them.
      if (authorName !== message.authorName || body !== message.body) {
        await transaction.issueMessage.update({
          where: { id: message.id },
          data: { authorName, body },
        });
      }
    }

    return issues.length;
  }

  /**
   * A buyer's sign-in account goes with their data. An organiser's does not: it is how they run
   * their events, and deleting it would take their team membership with it, so the page says so
   * and they close the organisation first. A number has no account.
   */
  private async eraseAccount(
    transaction: Prisma.TransactionClient,
    { accountEmail }: BuyerKeys,
  ): Promise<ErasureResult['account']> {
    if (accountEmail === null) {
      return 'none';
    }

    const user = await transaction.user.findUnique({
      where: { email: accountEmail },
      select: {
        id: true,
        platformRole: true,
        memberships: { select: { id: true }, take: 1 },
      },
    });

    if (!user) {
      return 'none';
    }

    if (user.memberships.length > 0 || user.platformRole !== null) {
      return 'kept';
    }

    // Sessions, sign-in methods, two-factor secrets and invitations all cascade.
    await transaction.user.delete({ where: { id: user.id } });

    return 'removed';
  }
}
