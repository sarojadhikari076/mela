import type { PaymentMethod } from '@mela/contracts';
import type { Prisma, PrismaClient } from '@mela/db';
import { addDays, dateInNepal, nepaliFiscalYear } from '@mela/i18n';

import { instalmentDues } from '../modules/bookings/domain/instalment-dues.js';
import { instalmentSchedule, type Payer } from '../modules/bookings/domain/instalment-schedule.js';
import { DocumentSequencesRepository } from '../modules/invoices/infrastructure/document-sequences.repository.js';

import { USERS } from './shared.js';

/**
 * Utsav Party Palace's money (doc 22, P1f): schedules, payments by cash, QR and bank taken by
 * `finance@` and `admin@`, receipts on Utsav's own series, one payment waiting to be seen and one
 * voided, so the booking page, takings and money due are each seen full, partial and empty. Some
 * payments are taken today, so today's takings show something whenever the seed runs. Safe to
 * repeat: a palace with payments is left as it is.
 */

type Db = Prisma.TransactionClient;

type SeedPayment = {
  amount: number;
  method: PaymentMethod;
  payer: string;
  /** Who took it: `finance@` unless said. */
  by?: 'finance' | 'admin';
  /** Days ago it was taken; 0 is today. */
  daysAgo: number;
  reference?: string;
  billNumber?: string;
  /** Recorded and not yet seen arrive, as a QR screenshot is. */
  waiting?: boolean;
  voidReason?: string;
};

type SeedMoney = {
  familyName: string;
  /** All in, VAT inside, in rupees. */
  total: number;
  payers: Payer[];
  /** Days before seeding the schedule was agreed. */
  agreedDaysAgo: number;
  payments: SeedPayment[];
};

const MONEY: readonly SeedMoney[] = [
  {
    familyName: 'Shrestha family',
    total: 19_50_000,
    payers: [
      { name: 'Hari Shrestha', shareBp: 6_000 },
      { name: 'Gopal Shrestha', shareBp: 4_000 },
    ],
    agreedDaysAgo: 2,
    payments: [
      { amount: 3_51_000, method: 'CASH', payer: 'Hari Shrestha', daysAgo: 2, billNumber: '1041' },
      {
        amount: 50_000,
        method: 'CASH',
        payer: 'Hari Shrestha',
        daysAgo: 2,
        voidReason: 'Entered twice by mistake',
      },
      {
        amount: 2_34_000,
        method: 'QR',
        payer: 'Gopal Shrestha',
        daysAgo: 0,
        reference: 'FP-2611-889120',
        billNumber: '1047',
      },
    ],
  },
  {
    familyName: 'Karki family',
    total: 8_40_000,
    payers: [{ name: 'Sunita Karki', shareBp: 10_000 }],
    agreedDaysAgo: 6,
    payments: [
      {
        amount: 2_52_000,
        method: 'BANK',
        payer: 'Sunita Karki',
        by: 'admin',
        daysAgo: 6,
        reference: 'NIC-55302',
      },
      {
        amount: 1_00_000,
        method: 'QR',
        payer: 'Sunita Karki',
        daysAgo: 0,
        reference: 'Screenshot shown',
        waiting: true,
      },
    ],
  },
  {
    familyName: 'Bhattarai family',
    total: 5_40_000,
    payers: [{ name: 'Ramesh Bhattarai', shareBp: 10_000 }],
    agreedDaysAgo: 9,
    payments: [
      {
        amount: 1_62_000,
        method: 'CASH',
        payer: 'Ramesh Bhattarai',
        daysAgo: 0,
        billNumber: '1048',
      },
    ],
  },
  {
    familyName: 'Gurung family',
    total: 9_00_000,
    payers: [{ name: 'Maya Gurung', shareBp: 10_000 }],
    agreedDaysAgo: 0,
    payments: [],
  },
];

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

  const [organization, finance, admin, halls] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: organizationId } }),
    // The shared accounts as `palace.ts` makes them members: the finance one and the admin.
    prisma.user.findUnique({ where: { email: USERS[2].email } }),
    prisma.user.findUnique({ where: { email: USERS[0].email } }),
    prisma.hall.findMany({ where: { organizationId }, select: { id: true, name: true } }),
  ]);

  if (!finance || !admin) {
    return;
  }

  const context: Context = {
    organizationId,
    venueName: organization.name,
    currency: organization.currency.trim(),
    today: dateInNepal(new Date()),
    cashiers: { finance, admin },
    halls: new Map(halls.map(({ id, name }) => [id, name])),
  };

  await prisma.$transaction(async (transaction) => {
    for (const money of MONEY) {
      await seedOne(transaction, context, money);
    }
  }, SEED_TRANSACTION);
}

async function seedOne(transaction: Db, context: Context, money: SeedMoney): Promise<void> {
  const booking = await transaction.booking.findFirst({
    where: { organizationId: context.organizationId, familyName: money.familyName },
  });

  if (!booking?.date) {
    return;
  }

  const functionOn = booking.date.toISOString().slice(0, 10);
  const terms = await transaction.bookingTerms.findUnique({
    where: { organizationId: context.organizationId },
  });
  const schedule = instalmentSchedule({
    totalMinor: rupees(money.total),
    advanceBp: terms?.advanceBp ?? 3_000,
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
  const paid: { amountMinor: number; payer: string }[] = [];

  for (const [index, payment] of money.payments.entries()) {
    const at = inNepal(addDays(context.today, -payment.daysAgo), 11 + index);
    const paymentId = await recordPayment(transaction, context, { booking, payment, index, at });

    if (payment.waiting) {
      continue;
    }

    if (!payment.voidReason) {
      paid.push({ amountMinor: rupees(payment.amount), payer: payment.payer });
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

type PaymentArgs = { booking: SeededBooking; payment: SeedPayment; index: number; at: Date };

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
      amountMinor: rupees(payment.amount),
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
  payment: SeedPayment;
  paymentId: string;
  at: Date;
  functionOn: string;
  paidMinor: number;
  dueMinor: number;
};

/** Its receipt on Utsav's own series, as the bookings module issues one (decision 723). */
async function issueReceipt(transaction: Db, context: Context, args: ReceiptArgs): Promise<void> {
  const { booking, payment, paymentId, at, functionOn, paidMinor, dueMinor } = args;
  const amountMinor = rupees(payment.amount);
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
        bookingCode: booking.id.slice(0, 8).toUpperCase(),
        hallName: (booking.hallId && context.halls.get(booking.hallId)) ?? '',
        functionOn,
        paidToDateMinor: paidMinor,
        balanceMinor: dueMinor,
      },
    },
  });
}
