import type { Prisma } from '@mela/db';
import { describe, expect, it } from 'vitest';

import type { InvoiceIssuer } from '../../invoices/index.js';
import type { OrdersRepository } from '../../orders/index.js';
import type { LedgerService } from '../../payouts/index.js';

import { PaidOrders, type PaidOrderDraft } from './paid-orders.js';

const paidAt = new Date('2027-05-01T18:30:00.000Z');

const draft = (change: Partial<PaidOrderDraft> = {}): PaidOrderDraft => ({
  organizationId: 'org-1',
  eventId: 'event-1',
  checkoutId: 'checkout-1',
  code: 'ML-ABC123',
  firstName: 'Ada',
  lastName: 'Byron',
  email: 'ada@example.com',
  subtotalMinor: 2500,
  discountMinor: 0,
  buyerFeeMinor: 150,
  vatMinor: 30,
  totalMinor: 2680,
  platformFeeMinor: 134,
  currency: 'GBP',
  feeMode: 'PASS_ON',
  vatRateBp: 2000,
  pricingVersion: 3,
  paidAt,
  items: [],
  answers: [],
  ...change,
});

type OutboxWriteArgs = { data: { topic: string } };

/** Everything the writer does, in the order it does it, against fakes of the three it calls. */
function writer() {
  const steps: string[] = [];
  const ledger: unknown[] = [];
  const timeline: unknown[] = [];
  const done = (step: string) => {
    steps.push(step);

    return Promise.resolve();
  };
  const orders = {
    create: () => done('order').then(() => 'order-1'),
    recordEvent: (_transaction: unknown, entry: unknown) => {
      timeline.push(entry);

      return done('timeline');
    },
  } as unknown as OrdersRepository;
  const ledgerService = {
    recordPaidOrder: (_transaction: unknown, order: unknown) => {
      ledger.push(order);

      return done('ledger');
    },
  } as unknown as LedgerService;
  const invoices = {
    issueFor: (_transaction: unknown, orderId: string) => done(`invoice ${orderId}`),
  } as unknown as InvoiceIssuer;
  const transaction = {
    outboxEvent: { create: ({ data }: OutboxWriteArgs) => done(`outbox ${data.topic}`) },
  } as unknown as Prisma.TransactionClient;
  const paid = new PaidOrders(orders, ledgerService, invoices);

  return {
    steps,
    ledger,
    timeline,
    record: (order: PaidOrderDraft) =>
      paid.record(transaction, order, { type: 'ORDER_PLACED', actorName: 'Ada Byron' }),
  };
}

describe('PaidOrders', () => {
  it('writes a sale, its first line, its tickets email, its ledger entry, then its invoice', async () => {
    const { steps, record } = writer();

    await expect(record(draft())).resolves.toBe('order-1');
    // The invoice comes last: its number's row stays locked until the transaction commits.
    expect(steps).toEqual(['order', 'timeline', 'outbox order.paid', 'ledger', 'invoice order-1']);
  });

  it('opens the timeline with the line the seller gives', async () => {
    const { timeline, record } = writer();

    await record(draft());

    expect(timeline).toEqual([
      {
        order: { id: 'order-1', organizationId: 'org-1' },
        type: 'ORDER_PLACED',
        actorName: 'Ada Byron',
      },
    ]);
  });

  it('owes the ledger what the sale took, through the provider that took it', async () => {
    const { ledger, record } = writer();

    await record(draft({ paymentProvider: 'STRIPE', paymentAccountId: 'acct_1' }));

    expect(ledger).toEqual([
      {
        id: 'order-1',
        organizationId: 'org-1',
        kind: 'SALE',
        currency: 'GBP',
        totalMinor: 2680,
        platformFeeMinor: 134,
        paymentProvider: 'STRIPE',
        paymentAccountId: 'acct_1',
        paidAt,
      },
    ]);
  });

  it('records a box office sale as one, with no provider, and invoices it', async () => {
    const { ledger, steps, record } = writer();

    await record(draft({ kind: 'BOX_OFFICE', checkoutId: null }));

    expect(ledger).toEqual([
      expect.objectContaining({
        kind: 'BOX_OFFICE',
        paymentProvider: null,
        paymentAccountId: null,
      }),
    ]);
    expect(steps.at(-1)).toBe('invoice order-1');
  });

  it('gives a guest their tickets with nothing owed and nothing invoiced', async () => {
    const { ledger, steps, record } = writer();

    await record(draft({ kind: 'GUEST', totalMinor: 0, platformFeeMinor: 0 }));

    expect(steps).toEqual(['order', 'timeline', 'outbox order.paid']);
    expect(ledger).toEqual([]);
  });
});
