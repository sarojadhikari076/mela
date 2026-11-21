import { describe, expect, it } from 'vitest';

import { boxOfficeTotal } from './box-office-total.js';

const rupees = (amountMinor: number) => ({ amountMinor, currency: 'NPR' as const });

const EVENT = {
  tickets: [
    {
      ticketTypeId: '019a0000-0000-7000-8000-000000000001',
      name: 'General',
      price: rupees(150_000),
      available: 10,
      isAllocated: false,
    },
    {
      ticketTypeId: '019a0000-0000-7000-8000-000000000002',
      name: 'VIP',
      price: rupees(500_000),
      available: 2,
      isAllocated: true,
    },
  ],
  homeCountry: 'NP' as const,
  smsFeeAtHome: rupees(500),
  smsFeeAbroad: rupees(2_000),
};

const [GENERAL, VIP] = EVENT.tickets.map(({ ticketTypeId }) => ticketTypeId) as [string, string];

describe('what a box office sale asks for (decision 456)', () => {
  it('adds the tickets at their all-in prices', () => {
    const total = boxOfficeTotal(
      EVENT,
      { [GENERAL]: 2, [VIP]: 1 },
      { phone: '', phoneCountry: 'NP' },
    );

    expect(total.ticketsMinor).toBe(800_000);
    expect(total.total).toEqual(rupees(800_000));
  });

  it('adds the SMS fee for the number’s country when the tickets are texted', () => {
    expect(
      boxOfficeTotal(EVENT, { [GENERAL]: 1 }, { phone: '9841000001', phoneCountry: 'NP' }).total,
    ).toEqual(rupees(150_500));
    expect(
      boxOfficeTotal(EVENT, { [GENERAL]: 1 }, { phone: '7700900123', phoneCountry: 'GB' }).total,
    ).toEqual(rupees(152_000));
  });

  it('charges no text for a sale with nothing in it yet', () => {
    const total = boxOfficeTotal(EVENT, {}, { phone: '9841000001', phoneCountry: 'NP' });

    expect(total.total.amountMinor).toBe(0);
    expect(total.smsFee).toEqual(rupees(500));
  });
});
