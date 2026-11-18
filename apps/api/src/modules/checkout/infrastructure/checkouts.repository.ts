import type { CheckoutDetails, Language } from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import type { OrderAnswer } from '../../catalog/index.js';
import { toStoredPayment, type PaymentRef } from '../../payments/index.js';
import type { LineAttendee } from '../domain/checkout-attendees.js';

const WITH_ITEMS = { items: { orderBy: { id: 'asc' } } } as const;

export type CheckoutRecord = Prisma.CheckoutGetPayload<{ include: typeof WITH_ITEMS }>;

export type NewCheckout = Omit<Prisma.CheckoutUncheckedCreateInput, 'items'> & {
  id: string;
  items: Omit<Prisma.CheckoutItemCreateManyInput, 'checkoutId'>[];
};

export type CheckoutPromo = {
  promoCodeId: string | null;
  promoCode: string | null;
  discountType: string | null;
  discountValue: number | null;
  discountTicketTypeIds: string[];
};

const OPEN_PAYMENT = {
  id: true,
  status: true,
  paymentProvider: true,
  paymentReference: true,
  paymentAccountId: true,
  paymentStartedAt: true,
} as const;

export type OpenPayment = Prisma.CheckoutGetPayload<{ select: typeof OPEN_PAYMENT }>;

/**
 * A payment that might have gone through with no order: never finished, and never given back. A
 * claimed refund that a crash left unsent is one too, so the next run sends it (decision 732).
 */
function openPayment(startedBefore: Date): Prisma.CheckoutWhereInput {
  return {
    status: { in: ['OPEN', 'EXPIRED', 'CANCELLED', 'REFUNDING'] },
    paymentReference: { not: null },
    paymentStartedAt: { lt: startedBefore },
  };
}

/**
 * A payment a provider made, where the buyer pays it if the provider hosts that, the attempt whose
 * price it was made for, and the payment it takes the place of: one the provider has said is over.
 */
type SavePaymentArgs = {
  payment: PaymentRef;
  url: string | null;
  attempt: number;
  replacing: PaymentRef | null;
};

/** Who started a checkout, as far as a buyer with no account can be known. */
export type CheckoutClient = { deviceKey: string; clientAddress: string };

export type ActiveCheckoutCounts = { device: number; address: number };

/** What the details step writes: the buyer's contact, their answers and each line's attendees. */
type SaveDetailsArgs = {
  organizationId: string;
  id: string;
  details: Omit<CheckoutDetails, 'answers' | 'attendees'>;
  orderAnswers: OrderAnswer[];
  attendees: ReadonlyMap<string, LineAttendee[]>;
  /**
   * Whether the number or how tickets are sent differs from the row that was read. That sets the
   * message fee, so like `savePromo` it needs no payment attached and starts a new attempt.
   */
  reprices: boolean;
  now: Date;
};

export const NO_PROMO: CheckoutPromo = {
  promoCodeId: null,
  promoCode: null,
  discountType: null,
  discountValue: null,
  discountTicketTypeIds: [],
};

/**
 * Buyers have no organisation, so routes find a checkout by its id before a tenant is known. The
 * signed token is what guards that read, and writes name the organisation as well.
 */
@Injectable()
export class CheckoutsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(id: string): Promise<CheckoutRecord | null> {
    return this.prisma.checkout.findUnique({ where: { id }, include: WITH_ITEMS });
  }

  findByClientKey(eventId: string, clientKey: string): Promise<CheckoutRecord | null> {
    return this.prisma.checkout.findUnique({
      where: { eventId_clientKey: { eventId, clientKey } },
      include: WITH_ITEMS,
    });
  }

  /** False when this key has already made a checkout, which is a repeat of the same request. */
  async create({ items, ...checkout }: NewCheckout): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.checkout.createMany({
        data: [checkout],
        skipDuplicates: true,
      });

      if (count > 0) {
        await transaction.checkoutItem.createMany({
          data: items.map((item) => ({ ...item, checkoutId: checkout.id })),
        });
      }

      return count > 0;
    });
  }

  /**
   * Open checkouts whose time has not run out, which is what "holding capacity" means from a
   * buyer's side. Counting these rather than hold rows heals itself: a lapsed checkout stops
   * counting without anything having to remember to decrement it.
   *
   * Not scoped to an organisation on purpose. Hoarding across several organisers' events is still
   * hoarding, and this read names no tenant's data.
   */
  async countActive(
    { deviceKey, clientAddress }: CheckoutClient,
    now: Date,
  ): Promise<ActiveCheckoutCounts> {
    const active = { status: 'OPEN', expiresAt: { gt: now } } as const;
    const [device, address] = await Promise.all([
      this.prisma.checkout.count({ where: { ...active, deviceKey } }),
      clientAddress
        ? this.prisma.checkout.count({ where: { ...active, clientAddress } })
        : Promise.resolve(0),
    ]);

    return { device, address };
  }

  findByPayment({ provider, reference }: PaymentRef): Promise<CheckoutRecord | null> {
    return this.prisma.checkout.findUnique({
      where: {
        paymentProvider_paymentReference: {
          paymentProvider: provider,
          paymentReference: reference,
        },
      },
      include: WITH_ITEMS,
    });
  }

  /** True for the one caller that closed it. A paid checkout finishes, even after it lapsed. */
  async finish(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    id: string,
  ): Promise<boolean> {
    const { count } = await transaction.checkout.updateMany({
      where: { id, organizationId, status: { in: ['OPEN', 'EXPIRED', 'CANCELLED'] } },
      data: { status: 'COMPLETED' },
    });

    return count > 0;
  }

  /** Extends the hold's time once. Later calls find `paymentStartedAt` set, and change nothing. */
  async startPayment(
    organizationId: string,
    id: string,
    now: Date,
    expiresAt: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.checkout.updateMany({
      where: { id, organizationId, status: 'OPEN', paymentStartedAt: null },
      data: { paymentStartedAt: now, expiresAt },
    });

    return count > 0;
  }

  /**
   * False when the price changed after `attempt` was read, so this payment asks for the old one.
   * The same payment saved twice is a repeat, because the provider's key returns it for the same
   * attempt. The account goes with it, so the payment is always asked about where it was made.
   */
  async savePayment(
    organizationId: string,
    id: string,
    { payment, url, attempt, replacing }: SavePaymentArgs,
  ): Promise<boolean> {
    const held = [payment, ...(replacing ? [replacing] : [])].map(({ provider, reference }) => ({
      paymentProvider: provider,
      paymentReference: reference,
    }));
    const { count } = await this.prisma.checkout.updateMany({
      where: {
        id,
        organizationId,
        paymentAttempt: attempt,
        OR: [{ paymentReference: null }, ...held],
      },
      data: { ...toStoredPayment(payment), paymentUrl: url },
    });

    return count > 0;
  }

  /**
   * Organisations with a payment that started before `startedBefore` and has no order yet.
   *
   * `groupBy` rather than `findMany` with `distinct`, because this wants a handful of ids and
   * Prisma's `distinct` is not always pushed into the query — without an `orderBy` it can read
   * every matching row and reduce them in the client, which on a reconciliation tick is the whole
   * backlog in memory to produce a short list. `GROUP BY` is unambiguous, and
   * `checkout_open_payment_idx` is what makes it cheap.
   */
  async organizationsWithOpenPayments(startedBefore: Date): Promise<string[]> {
    const rows = await this.prisma.checkout.groupBy({
      by: ['organizationId'],
      where: openPayment(startedBefore),
    });

    return rows.map(({ organizationId }) => organizationId);
  }

  /**
   * Never asked about first, then the longest since it was: a backlog clears in the order buyers
   * paid, and payments that never settle can't keep newer ones out of the batch.
   */
  findOpenPayments(
    organizationId: string,
    startedBefore: Date,
    take: number,
  ): Promise<OpenPayment[]> {
    return this.prisma.checkout.findMany({
      where: { organizationId, ...openPayment(startedBefore) },
      orderBy: [{ paymentCheckedAt: { sort: 'asc', nulls: 'first' } }, { paymentStartedAt: 'asc' }],
      take,
      select: OPEN_PAYMENT,
    });
  }

  async markPaymentChecked(organizationId: string, id: string, at: Date): Promise<void> {
    await this.prisma.checkout.updateMany({
      where: { id, organizationId },
      data: { paymentCheckedAt: at },
    });
  }

  /** The language the buyer is paying in, which they may have changed since starting. */
  async saveLanguage(organizationId: string, id: string, language: Language): Promise<void> {
    await this.prisma.checkout.updateMany({ where: { id, organizationId }, data: { language } });
  }

  /** Only ever after the provider has confirmed the payment can no longer be taken. */
  async clearPayment(organizationId: string, id: string): Promise<void> {
    await this.prisma.checkout.updateMany({
      where: { id, organizationId },
      data: { ...toStoredPayment(null), paymentUrl: null, paymentAttempt: { increment: 1 } },
    });
  }

  /**
   * Changes the price, so it starts a new payment attempt, which a payment priced before it can't
   * be saved under. False once a payment is attached: the buyer may be paying it in another tab.
   */
  async savePromo(organizationId: string, id: string, promo: CheckoutPromo): Promise<boolean> {
    const { count } = await this.prisma.checkout.updateMany({
      where: { id, organizationId, status: 'OPEN', paymentReference: null },
      data: { ...promo, paymentAttempt: { increment: 1 } },
    });

    return count > 0;
  }

  /**
   * Takes a paid checkout that can't become an order out of `finish`'s reach before its money goes
   * back (decision 732). False when a parallel call completed it first: that order stands, and the
   * payment is its. Claiming again is allowed, so a refund a crash interrupted can be finished.
   */
  async claimForRefund(organizationId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.checkout.updateMany({
      where: { id, organizationId, status: { in: ['OPEN', 'EXPIRED', 'CANCELLED', 'REFUNDING'] } },
      data: { status: 'REFUNDING' },
    });

    return count > 0;
  }

  /**
   * Only a claimed checkout can be marked, in the same statement as the write, so however often a
   * provider repeats the payment that led here, only the first call returns true and the buyer is
   * told once, and an order completed in parallel is never turned into a refund.
   */
  async markRefunded(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    id: string,
  ): Promise<boolean> {
    const { count } = await transaction.checkout.updateMany({
      where: { id, organizationId, status: 'REFUNDING' },
      data: { status: 'REFUNDED' },
    });

    return count > 0;
  }

  async remove(organizationId: string, id: string): Promise<void> {
    await this.prisma.checkout.deleteMany({ where: { id, organizationId } });
  }

  async saveDetails({
    organizationId,
    id,
    details,
    orderAnswers,
    attendees,
    reprices,
    now,
  }: SaveDetailsArgs): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const open = {
        id,
        organizationId,
        status: 'OPEN' as const,
        expiresAt: { gt: now },
        ...(reprices ? { paymentReference: null } : {}),
      };
      const attempt = reprices ? { paymentAttempt: { increment: 1 } } : {};
      // A proof belongs to the number the row holds, so a different number loses it and the same
      // one keeps it, each decided by the `WHERE` of the statement that writes it (decision 448).
      // A first save always changes the number from blank, so that is the one-statement case.
      const { count: changed } = await transaction.checkout.updateMany({
        where: { ...open, NOT: { phone: details.phone } },
        data: { ...details, orderAnswers, phoneVerifiedAt: null, ...attempt },
      });
      const count =
        changed > 0
          ? changed
          : (
              await transaction.checkout.updateMany({
                where: { ...open, phone: details.phone },
                data: { ...details, orderAnswers, ...attempt },
              })
            ).count;

      if (count === 0) {
        return false;
      }

      const lines = [...attendees];

      // One statement, not one per line: this runs inside the checkout's transaction, where each
      // round trip holds a PgBouncer server connection for another network hop. `checkout_id` is
      // in the `WHERE`, so an item id from someone else's checkout writes nothing.
      if (lines.length > 0) {
        await transaction.$executeRaw`
          UPDATE "checkout_item" AS item
          SET attendees = source.attendees
          FROM (VALUES ${Prisma.join(
            lines.map(
              ([itemId, line]) => Prisma.sql`(${itemId}::uuid, ${JSON.stringify(line)}::jsonb)`,
            ),
          )}) AS source(id, attendees)
          WHERE item.id = source.id AND item.checkout_id = ${id}::uuid
        `;
      }

      return true;
    });
  }

  /**
   * Only with no payment on it: one started since the caller took the last one back could still
   * finish the order, after the places and the code's use had gone back.
   */
  async cancel(organizationId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.checkout.updateMany({
      where: { id, organizationId, status: 'OPEN', paymentReference: null },
      data: { status: 'CANCELLED' },
    });

    return count > 0;
  }

  /** Open ones are left alone. An order keeps what it needs, so these rows are safe to clear. */
  async deleteClosed(before: Date): Promise<number> {
    const { count } = await this.prisma.checkout.deleteMany({
      where: { status: { not: 'OPEN' }, updatedAt: { lt: before } },
    });

    return count;
  }

  async markExpired(id: string): Promise<void> {
    await this.prisma.checkout.updateMany({
      where: { id, status: 'OPEN' },
      data: { status: 'EXPIRED' },
    });
  }

  /** From the worker, which has no tenant. False for a checkout that no longer exists. */
  async hasPayment(id: string): Promise<boolean> {
    const found = await this.prisma.checkout.findFirst({
      where: { id, paymentReference: { not: null } },
      select: { id: true },
    });

    return found !== null;
  }
}
