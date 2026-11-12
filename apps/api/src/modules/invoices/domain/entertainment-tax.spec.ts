import { describe, expect, it } from 'vitest';

import { entertainmentTax, taxOn, withoutVat, type AdmissionGroup } from './entertainment-tax.js';

const GROUP: AdmissionGroup = {
  eventId: 'kathmandu',
  eventName: 'Dhun Nights: Kathmandu',
  startsAt: new Date('2027-03-20T12:15:00Z'),
  vatRateBp: 0,
  tickets: 2,
  grossMinor: 300_000,
};

describe('entertainment tax', () => {
  it('is charged on the admission without the VAT inside it', () => {
    // Rs 1,130 with 13% inside is Rs 1,000 of admission.
    expect(withoutVat(113_000, 1300)).toBe(100_000);
    expect(withoutVat(150_000, 0)).toBe(150_000);
  });

  it('rounds half up to the paisa, as prices do', () => {
    expect(taxOn(100_010, 500)).toBe(5_001);
    expect(taxOn(100_009, 500)).toBe(5_000);
  });

  it('adds up each event across its VAT rates, and taxes each event once, first show first', () => {
    const lines = entertainmentTax(
      [
        GROUP,
        { ...GROUP, vatRateBp: 1300, tickets: 1, grossMinor: 113_000 },
        {
          ...GROUP,
          eventId: 'pokhara',
          eventName: 'Dhun Nights: Pokhara',
          startsAt: new Date('2026-10-17T12:15:00Z'),
          tickets: 1,
          grossMinor: 120_000,
        },
      ],
      500,
    );

    expect(lines).toEqual([
      expect.objectContaining({
        eventId: 'pokhara',
        tickets: 1,
        admissionsMinor: 120_000,
        taxMinor: 6_000,
      }),
      expect.objectContaining({
        eventId: 'kathmandu',
        tickets: 3,
        admissionsMinor: 400_000,
        taxMinor: 20_000,
      }),
    ]);
  });

  it('is nothing at a rate of nothing, and for a period with no sales', () => {
    expect(entertainmentTax([GROUP], 0)[0]?.taxMinor).toBe(0);
    expect(entertainmentTax([], 500)).toEqual([]);
  });
});
