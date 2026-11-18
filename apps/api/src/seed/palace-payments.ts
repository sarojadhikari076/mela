import { readableCode } from '@mela/contracts';
import type { Prisma, PrismaClient } from '@mela/db';
import { addDays, dateInNepal, nepaliFiscalYear } from '@mela/i18n';

import { instalmentDues } from '../modules/bookings/domain/instalment-dues.js';
import { instalmentSchedule } from '../modules/bookings/domain/instalment-schedule.js';
import { DocumentSequencesRepository } from '../modules/invoices/infrastructure/document-sequences.repository.js';

import { MONEY, type SeedMoney, type SeedPayment } from './palace-money-data.js';
import { USERS } from './shared.js';

/**
 * Utsav Party Palace's money (doc 22, P1f): schedules, payments by cash, QR and bank taken by
 * `finance@` and `admin@`, receipts on Utsav's own series, one payment waiting to be seen and one
 * voided, so the booking page, takings and money due are each seen full, partial and empty. Some
 * payments are taken today, so today's takings show something whenever the seed runs. Safe to
 * repeat: a palace with payments is left as it is.
 */

type Db = Prisma.TransactionClient;

/** A moment in Kathmandu on a day, which is 5 hours 45 minutes ahead of UTC all year. */
const inNepal = (date: string, hour: number) =>
  new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+05:45`);

const atDay = (date: string) => new Date(`${date}T00:00:00Z`);

const rupees = (amount: number) => amount * 100;

/** Longer than Prisma's five seconds, for a loaded machine running several suites at once. */
const SEED_TRANSACTION = { timeout: 60_000, maxWait: 30_000 };

type Context = {
  organizationId: string;
  venueName: string;
  currency: string;
  today: string;
  cashiers: Record<'finance' | 'admin', { id: string; name: string }>;
  halls: Map<string, string>;
};

export async function seedPalacePayments(
  prisma: PrismaClient,
  organizationId: string,
): Promise<void> {
  if ((await prisma.bookingPayment.count({ where: { organizationId } })) > 0) {
    return;
  }

  await seedMoney(prisma, organizationId, MONEY);
}

/** Schedules, payments and receipts for these families' bookings, in one transaction. */
export async function seedMoney(
  prisma: PrismaClient,
  organizationId: string,
  list: readonly SeedMoney[],
): Promise<void> {
  const context = await contextOf(prisma, organizationId);

  if (!context) {
    return;
  }

  await prisma.$transaction(async (transaction) => {
    for (const money of list) {
      await seedOne(transaction, context, money);
    }
  }, SEED_TRANSACTION);
}

/** The venue, its cashiers and halls, as every payment and receipt names them. */
async function contextOf(prisma: PrismaClient, organizationId: string): Promise<Context | null> {
  const [organization, finance, admin, halls] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: organizationId } }),
    // The shared accounts as `palace.ts` makes them members: the finance one and the admin.
    prisma.user.findUnique({ where: { email: USERS[2].email } }),
    prisma.user.findUnique({ where: { email: USERS[0].email } }),
    prisma.hall.findMany({ where: { organizationId }, select: { id: true, name: true } }),
  ]);

  if (!finance || !admin) {
    return null;
  }

  return {
    organizationId,
    venueName: organization.name,
    currency: organization.currency.trim(),
    today: dateInNepal(new Date()),
    cashiers: { finance, admin },
    halls: new Map(halls.map(({ id, name }) => [id, name])),
  };
}

type ScheduleArgs = {
  booking: { id: string; advanceMinor: number | null };
  money: SeedMoney;
  totalMinor: number;
  functionOn: string;
};

/**
 * The booking's schedule, as the bookings module draws it: an accepted quote's total and advance
 * when it has one, the typed total and the terms' share when not.
 */
async function drawSchedule(
  transaction: Db,
  context: Context,
  { booking, money, totalMinor, functionOn }: ScheduleArgs,
) {
  const terms = await transaction.bookingTerms.findUnique({
    where: { organizationId: context.organizationId },
  });
  const schedule = instalmentSchedule({
    totalMinor,
    advanceBp: terms?.advanceBp ?? 3_000,
    ...(booking.advanceMinor !== null && { advanceMinor: booking.advanceMinor }),
    balanceDueDays: terms?.balanceDueDays ?? 7,
    bookedOn: addDays(context.today, -money.agreedDaysAgo),
    functionOn,
    between: [],
    payers: money.payers,
  });

  await transaction.bookingInstalment.createMany({
    data: schedule.map(({ dueOn, ...instalment }) => ({
      ...instalment,
      organizationId: context.organizationId,
      bookingId: booking.id,
      dueOn: atDay(dueOn),
    })),
  });

  const scheduled = (
    await transaction.bookingInstalment.findMany({ where: { bookingId: booking.id } })
  ).map(({ dueOn, ...row }) => ({ ...row, dueOn: dueOn.toISOString().slice(0, 10) }));
  const advanceMinor = schedule
    .filter(({ stage }) => stage === 'ADVANCE')
    .reduce((total, { amountMinor }) => total + amountMinor, 0);

  return { scheduled, advanceMinor };
}

async function seedOne(transaction: Db, context: Context, money: SeedMoney): Promise<void> {
  const booking = await transaction.booking.findFirst({
    where: { organizationId: context.organizationId, familyName: money.familyName },
  });

  if (!booking?.date) {
    return;
  }

  const functionOn = booking.date.toISOString().slice(0, 10);
  const totalMinor = booking.totalMinor ?? rupees(money.total);
  const { scheduled, advanceMinor } = await drawSchedule(transaction, context, {
    booking,
    money,
    totalMinor,
    functionOn,
  });
  const paid: { amountMinor: number; payer: string }[] = [];

  for (const [index, seed] of money.payments.entries()) {
    const seen = paid.reduce((total, { amountMinor }) => total + amountMinor, 0);
    const payment = { ...seed, amountMinor: amountOf(seed, { totalMinor, advanceMinor, seen }) };
    const at = inNepal(addDays(context.today, -payment.daysAgo), 11 + index);
    const paymentId = await recordPayment(transaction, context, { booking, payment, index, at });

    if (payment.waiting) {
      continue;
    }

    if (!payment.voidReason) {
      paid.push({ amountMinor: payment.amountMinor, payer: payment.payer });
    }

    const dues = instalmentDues(scheduled, paid, context.today);

    await issueReceipt(transaction, context, {
      booking,
      payment,
      paymentId,
      at,
      functionOn,
      paidMinor: dues.paidMinor,
      dueMinor: dues.dueMinor,
    });

    if (payment.voidReason !== undefined) {
      await voidPayment(transaction, context, paymentId, payment.voidReason, tenMinutesOn(at));
    }
  }
}

/** Voided by `admin@`, payment and receipt together, as the bookings module voids one. */
async function voidPayment(
  transaction: Db,
  context: Context,
  paymentId: string,
  reason: string,
  at: Date,
): Promise<void> {
  await transaction.bookingPayment.update({
    where: { id: paymentId },
    data: {
      status: 'VOIDED',
      voidedByName: context.cashiers.admin.name,
      voidedAt: at,
      voidReason: reason,
    },
  });
  await transaction.receipt.updateMany({
    where: { paymentId },
    data: { voidedAt: at, voidReason: reason },
  });
}

type SeededBooking = { id: string; hallId: string | null };

/** A seed payment with its amount worked out, in paisa. */
type ResolvedPayment = SeedPayment & { amountMinor: number };

type PaymentArgs = {
  booking: SeededBooking;
  payment: ResolvedPayment;
  index: number;
  at: Date;
};

type Owed = { totalMinor: number; advanceMinor: number; seen: number };

/** A seed payment's amount in paisa, whole rupees for a share of the advance. */
function amountOf({ amount }: SeedPayment, { totalMinor, advanceMinor, seen }: Owed): number {
  if (amount === 'REST') {
    return totalMinor - seen;
  }

  if (amount === 'ADVANCE_LEFT') {
    return advanceMinor - seen;
  }

  return typeof amount === 'number'
    ? rupees(amount)
    : Math.round((advanceMinor * amount.advanceBp) / 10_000 / 100) * 100;
}

/** The payment as a cashier records it, seen or not; one voided is voided after its receipt. */
async function recordPayment(
  transaction: Db,
  context: Context,
  { booking, payment, index, at }: PaymentArgs,
): Promise<string> {
  const cashier = context.cashiers[payment.by ?? 'finance'];
  const seen = payment.waiting !== true;
  const { id } = await transaction.bookingPayment.create({
    data: {
      organizationId: context.organizationId,
      bookingId: booking.id,
      clientKey: `seed-${booking.id}-${String(index)}`,
      amountMinor: payment.amountMinor,
      currency: context.currency,
      method: payment.method,
      payer: payment.payer,
      reference: payment.reference ?? null,
      venueBillNumber: payment.billNumber ?? null,
      status: seen ? 'CONFIRMED' : 'RECORDED',
      receivedById: cashier.id,
      receivedByName: cashier.name,
      recordedAt: at,
      ...(seen && { confirmedById: cashier.id, confirmedByName: cashier.name, confirmedAt: at }),
    },
    select: { id: true },
  });

  return id;
}

const tenMinutesOn = (at: Date) => new Date(at.getTime() + 600_000);

type ReceiptArgs = {
  booking: SeededBooking;
  payment: ResolvedPayment;
  paymentId: string;
  at: Date;
  functionOn: string;
  paidMinor: number;
  dueMinor: number;
};

/** Its receipt on Utsav's own series, as the bookings module issues one (decision 723). */
async function issueReceipt(transaction: Db, context: Context, args: ReceiptArgs): Promise<void> {
  const { booking, payment, paymentId, at, functionOn, paidMinor, dueMinor } = args;
  const { amountMinor } = payment;
  const fiscalYear = nepaliFiscalYear(at);
  const number = await new DocumentSequencesRepository().next(transaction, {
    organizationId: context.organizationId,
    series: 'RECEIPT',
    fiscalYear,
  });

  await transaction.receipt.create({
    data: {
      organizationId: context.organizationId,
      bookingId: booking.id,
      paymentId,
      fiscalYear,
      number,
      amountMinor,
      issuedAt: at,
      facts: {
        venueName: context.venueName,
        fiscalYear,
        number,
        amountMinor,
        currency: context.currency,
        method: payment.method,
        reference: payment.reference ?? null,
        venueBillNumber: payment.billNumber ?? null,
        receivedFrom: payment.payer,
        cashierName: context.cashiers[payment.by ?? 'finance'].name,
        bookingCode: readableCode(booking.id),
        hallName: (booking.hallId && context.halls.get(booking.hallId)) ?? '',
        functionOn,
        paidToDateMinor: paidMinor,
        balanceMinor: dueMinor,
      },
    },
  });
}
