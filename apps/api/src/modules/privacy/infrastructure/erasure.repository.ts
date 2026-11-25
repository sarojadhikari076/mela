import type { AccountDeletion, ErasureResult } from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { AccountOnTeamError } from '../domain/erasure-errors.js';
import { ERASED_NAME, scrubText } from '../domain/erasure.js';

import { eraseBookings } from './booking-erasure.js';
import type { BuyerKeys } from './buyer-keys.js';
import { eraseComplaints } from './complaint-erasure.js';
import { added, NOTHING_ERASED, type Erased } from './erasure-counts.js';
import { identifiersOf, type Identifiers } from './erasure-identifiers.js';
import type { ErasureWrite, ScrubTerm } from './erasure-write.js';
import { FamilyPackErasure } from './family-pack-erasure.js';
import { eraseOccasions } from './occasion-erasure.js';

export type { ScrubTerm } from './erasure-write.js';

/**
 * One person to erase: what reaches them, the number whose own gift book goes with them (decision
 * 957), and who they become in what is kept.
 */
export type ErasureTarget = { keys: BuyerKeys; phone: string | null; write: ErasureWrite };

/**
 * Erasure is rare and its code is spent before it starts, so it is given longer than Prisma's five
 * seconds. The writes are a statement per table, not per row, so it rarely needs much of it.
 */
const ERASURE_TRANSACTION = { timeout: 30_000 };
/** Timeline entries rewritten per statement, well inside Postgres's limit on parameters. */
const REWRITE_CHUNK = 500;

type TimelineEntry = { id: string; actorName: string; data: Prisma.JsonValue };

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
/**
 * An account on a team, or with a platform role, isn't closed by its owner (decision 1048): Mela
 * Business and the dashboard close those, once what it answers for is handed over (decision 767).
 */
async function refuseTeamAccount(client: Prisma.TransactionClient, userId: string): Promise<void> {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { platformRole: true, memberships: { select: { id: true }, take: 1 } },
  });

  if (user && (user.memberships.length > 0 || user.platformRole !== null)) {
    throw new AccountOnTeamError();
  }
}

@Injectable()
export class ErasureRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly familyPack: FamilyPackErasure,
  ) {}

  /** How the person these keys reach was written down, read before anything is changed. */
  identifiersFor(keys: BuyerKeys, ownEmails: readonly string[]): Promise<Identifiers> {
    return identifiersOf(this.prisma, keys, ownEmails);
  }

  /**
   * One transaction, because a half-erased person is worse than either end of it: the rows that
   * still name them would have no copy of their data left to explain why.
   */
  async erase(target: ErasureTarget): Promise<ErasureResult> {
    const { result, images } = await this.prisma.$transaction(async (transaction) => {
      const { erased, images: taken } = await this.eraseIn(transaction, target);
      const account = await this.eraseAccount(transaction, target.keys);

      return {
        images: taken,
        result: { erasedAt: target.write.now.toISOString(), ...erased, account },
      };
    }, ERASURE_TRANSACTION);

    await this.familyPack.takeDown(images);

    return result;
  }

  /** Refused before a code is sent, so an account on a team is never sent one that can't work. */
  async assertMayClose(userId: string): Promise<void> {
    await refuseTeamAccount(this.prisma, userId);
  }

  /**
   * A buyer account closed by its owner (decision 1048): everything each of its contacts reaches,
   * then the account itself, in one transaction. Sessions, sign-in methods, devices, proved
   * contacts and preferences cascade with it; reports made from it keep their scrubbed record. An
   * account on a team, or with a platform role, is refused: Mela Business and the dashboard close
   * those, which hands over what it answers for first (decision 767).
   */
  async eraseHolder(
    userId: string,
    targets: readonly ErasureTarget[],
    now: Date,
  ): Promise<AccountDeletion> {
    const { result, images } = await this.prisma.$transaction(async (transaction) => {
      await refuseTeamAccount(transaction, userId);

      let total = NOTHING_ERASED;
      const taken: string[] = [];

      for (const target of targets) {
        const { erased, images: own } = await this.eraseIn(transaction, target);

        total = added(total, erased);
        taken.push(...own);
      }

      await transaction.user.deleteMany({ where: { id: userId } });

      return { images: taken, result: { erasedAt: now.toISOString(), ...total } };
    }, ERASURE_TRANSACTION);

    await this.familyPack.takeDown(images);

    return result;
  }

  /** Everything one target reaches, inside the caller's transaction, less any sign-in account. */
  private async eraseIn(
    transaction: Prisma.TransactionClient,
    { keys, phone, write }: ErasureTarget,
  ): Promise<{ erased: Erased; images: string[] }> {
    const [orders, tickets, answers] = await this.eraseOrders(transaction, keys, write);
    const checkouts = await this.eraseCheckouts(transaction, keys, write);
    const reports = await this.eraseReports(transaction, keys, write);

    await eraseComplaints(transaction, keys.complaints, write);
    // A vendor's waitlist row is nobody's record but theirs, so it goes whole (decision 1104).
    if (keys.vendorInterest) {
      await transaction.vendorInterest.deleteMany({ where: keys.vendorInterest });
    }
    const pack = await this.familyPack.erase(transaction, keys.bookings, phone);
    const bookings = await eraseBookings(transaction, keys.bookings, write);
    // After the bookings' family fields, so the database's mirror of a booking (decision 1112)
    // isn't made again on the way; the number's member rows still name it.
    await eraseOccasions(transaction, keys.occasionMembers, phone);

    return {
      images: pack.images,
      erased: { orders, tickets, answers, checkouts, reports, bookings, gifts: pack.gifts },
    };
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
