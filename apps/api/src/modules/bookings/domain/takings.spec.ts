import { describe, expect, it } from 'vitest';

import { takingsByCashier, type TakenPayment } from './takings.js';

/**
 * Decision 724: a venue's takings by cashier, for counting the till against what each cashier
 * confirmed. Only money a cashier has seen arrive counts; what is recorded and not yet seen, and
 * what was voided, are shown apart so nothing is hidden.
 */
const rupees = (amount: number) => amount * 100;

const payment = (overrides: Partial<TakenPayment>): TakenPayment => ({
  cashierId: 'kamala',
  cashierName: 'Kamala Shrestha',
  method: 'CASH',
  amountMinor: rupees(10_000),
  status: 'CONFIRMED',
  ...overrides,
});

describe('takingsByCashier', () => {
  it('adds up what each cashier confirmed, by method, with what is waiting and voided apart', () => {
    const takings = takingsByCashier([
      payment({ amountMinor: rupees(50_000) }),
      payment({ method: 'QR', amountMinor: rupees(25_000) }),
      payment({ method: 'QR', amountMinor: rupees(5_000), status: 'RECORDED' }),
      payment({ amountMinor: rupees(2_000), status: 'VOIDED' }),
      payment({ cashierId: 'bikash', cashierName: 'Bikash Rai', method: 'CHEQUE' }),
    ]);

    expect(takings.cashiers).toEqual([
      {
        cashierId: 'bikash',
        cashierName: 'Bikash Rai',
        byMethod: { CASH: 0, QR: 0, BANK: 0, CHEQUE: rupees(10_000), WALLET: 0 },
        confirmedMinor: rupees(10_000),
        confirmedCount: 1,
        waitingMinor: 0,
        waitingCount: 0,
        voidedMinor: 0,
        voidedCount: 0,
      },
      {
        cashierId: 'kamala',
        cashierName: 'Kamala Shrestha',
        byMethod: { CASH: rupees(50_000), QR: rupees(25_000), BANK: 0, CHEQUE: 0, WALLET: 0 },
        confirmedMinor: rupees(75_000),
        confirmedCount: 2,
        waitingMinor: rupees(5_000),
        waitingCount: 1,
        voidedMinor: rupees(2_000),
        voidedCount: 1,
      },
    ]);
    expect(takings.total).toMatchObject({
      byMethod: {
        CASH: rupees(50_000),
        QR: rupees(25_000),
        BANK: 0,
        CHEQUE: rupees(10_000),
        WALLET: 0,
      },
      confirmedMinor: rupees(85_000),
      waitingMinor: rupees(5_000),
      voidedMinor: rupees(2_000),
    });
  });

  it('has nobody and nothing when no money came in', () => {
    expect(takingsByCashier([])).toEqual({
      cashiers: [],
      total: {
        byMethod: { CASH: 0, QR: 0, BANK: 0, CHEQUE: 0, WALLET: 0 },
        confirmedMinor: 0,
        confirmedCount: 0,
        waitingMinor: 0,
        waitingCount: 0,
        voidedMinor: 0,
        voidedCount: 0,
      },
    });
  });
});
