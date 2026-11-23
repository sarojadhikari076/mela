import { describe, expect, it } from 'vitest';

import {
  AllocationSoldOutError,
  BoxOfficeTicketUnavailableError,
  NotAllocatedError,
} from './box-office-errors.js';
import { isSameSale, planDoorSale, priceDoorSale } from './door-sale.js';

const GENERAL = {
  id: 'general',
  name: 'General entry',
  itemType: 'ADMISSION',
  priceMinor: 150_000,
  currency: 'NPR',
  available: 10,
  poolIds: ['hall'],
};
const VIP = { ...GENERAL, id: 'vip', name: 'Front of stage', priceMinor: 300_000 };
const MINE = { id: 'allocation-1', ticketTypeId: 'general', quantity: 5, sold: 3 };

describe('planDoorSale', () => {
  it('sells from what was set aside for the seller first', () => {
    expect(
      planDoorSale([{ ticketTypeId: 'general', quantity: 2 }], [GENERAL], [MINE], true),
    ).toEqual([{ ticket: GENERAL, quantity: 2, allocation: MINE }]);
  });

  it('refuses more than is left of an allocation, without falling back to open stock', () => {
    expect(() =>
      planDoorSale([{ ticketTypeId: 'general', quantity: 3 }], [GENERAL], [MINE], true),
    ).toThrow(AllocationSoldOutError);
  });

  it('counts two lines of one ticket together against the allocation', () => {
    expect(() =>
      planDoorSale(
        [
          { ticketTypeId: 'general', quantity: 1 },
          { ticketTypeId: 'general', quantity: 2 },
        ],
        [GENERAL],
        [MINE],
        true,
      ),
    ).toThrow(AllocationSoldOutError);
  });

  it('sells open stock to door staff, and never to a Seller', () => {
    expect(
      planDoorSale([{ ticketTypeId: 'vip', quantity: 1 }], [GENERAL, VIP], [MINE], true),
    ).toEqual([{ ticket: VIP, quantity: 1, allocation: null }]);
    expect(() =>
      planDoorSale([{ ticketTypeId: 'vip', quantity: 1 }], [GENERAL, VIP], [MINE], false),
    ).toThrow(NotAllocatedError);
  });

  it('refuses a ticket the box office does not sell', () => {
    expect(() =>
      planDoorSale([{ ticketTypeId: 'gone', quantity: 1 }], [GENERAL], [], true),
    ).toThrow(BoxOfficeTicketUnavailableError);
  });
});

describe('priceDoorSale', () => {
  const lines = [{ ticket: GENERAL, quantity: 2, allocation: null }];
  const terms = {
    fee: { percentBp: 500, fixedMinor: 0, capMinor: 100_000 },
    sms: { home: 1_000, abroad: 5_000 },
  };
  const base = { lines, currency: 'NPR', vatRateBp: 0, textedTo: null, terms };

  it('charges exactly what checkout does: Mela’s fee passed on in the all-in price', () => {
    const price = priceDoorSale({ ...base, feeMode: 'PASS_ON' });

    expect(price).toMatchObject({
      subtotalMinor: 300_000,
      buyerFeeMinor: 15_000,
      platformFeeMinor: 15_000,
      totalMinor: 315_000,
    });
  });

  it('takes an absorbed fee out of the organiser’s share, as online', () => {
    expect(priceDoorSale({ ...base, feeMode: 'ABSORB' })).toMatchObject({
      buyerFeeMinor: 0,
      platformFeeMinor: 15_000,
      totalMinor: 300_000,
    });
  });

  it('adds the SMS fee for a texted ticket, at home or abroad', () => {
    expect(
      priceDoorSale({ ...base, feeMode: 'PASS_ON', textedTo: '+9779812345678' }).messageFeeMinor,
    ).toBe(1_000);
    expect(
      priceDoorSale({ ...base, feeMode: 'PASS_ON', textedTo: '+447400123456' }).messageFeeMinor,
    ).toBe(5_000);
  });

  it('charges the organisation’s own fee where staff set one (decision 495)', () => {
    const negotiated = { ...terms, fee: { percentBp: 300, fixedMinor: 0, capMinor: 100_000 } };

    expect(priceDoorSale({ ...base, feeMode: 'PASS_ON', terms: negotiated })).toMatchObject({
      buyerFeeMinor: 9_000,
      platformFeeMinor: 9_000,
    });
  });

  it('refuses to text a ticket in a currency with no SMS price', () => {
    expect(() =>
      priceDoorSale({
        ...base,
        feeMode: 'PASS_ON',
        textedTo: '+9779812345678',
        terms: { ...terms, sms: null },
      }),
    ).toThrow(/No SMS fee/);
  });
});

describe('isSameSale', () => {
  const made = {
    items: [
      { ticketTypeId: 'general', quantity: 2 },
      { ticketTypeId: 'vip', quantity: 1 },
    ],
    doorPayment: 'CASH',
  };

  it('is the same sale for the same tickets, however the lines are split or ordered', () => {
    expect(
      isSameSale(made, {
        lines: [
          { ticketTypeId: 'vip', quantity: 1 },
          { ticketTypeId: 'general', quantity: 1 },
          { ticketTypeId: 'general', quantity: 1 },
        ],
        payment: 'CASH',
      }),
    ).toBe(true);
  });

  it('is another sale for another number, ticket or way of paying (decision 1057)', () => {
    const lines = [
      { ticketTypeId: 'general', quantity: 2 },
      { ticketTypeId: 'vip', quantity: 1 },
    ];

    expect(
      isSameSale(made, { lines: [{ ticketTypeId: 'general', quantity: 3 }], payment: 'CASH' }),
    ).toBe(false);
    expect(isSameSale(made, { lines: lines.slice(0, 1), payment: 'CASH' })).toBe(false);
    expect(isSameSale(made, { lines, payment: 'QR' })).toBe(false);
    expect(
      isSameSale(made, {
        lines: [...lines.slice(0, 1), { ticketTypeId: 'door', quantity: 1 }],
        payment: 'CASH',
      }),
    ).toBe(false);
  });
});
