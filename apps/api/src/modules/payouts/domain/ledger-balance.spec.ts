import { describe, expect, it } from 'vitest';

import { releaseAt, summarise, type BalanceRow } from './ledger-balance.js';

const NOW = new Date('2027-03-20T12:00:00Z');
const POLICY = { basis: 'EVENT_END', days: 7 } as const;
const day = (iso: string) => new Date(`${iso}T20:00:00Z`);

describe('when proceeds come out of their hold', () => {
  it("is a number of days after the event's last night ends, for a new organiser", () => {
    expect(releaseAt({ eventEndsAt: day('2027-03-10'), paidOn: null }, POLICY)).toEqual(
      day('2027-03-17'),
    );
  });

  it('is a number of days after the sale, for an organiser Mela trusts', () => {
    expect(
      releaseAt(
        { eventEndsAt: day('2027-09-01'), paidOn: day('2027-03-10') },
        { basis: 'PAYMENT', days: 2 },
      ),
    ).toEqual(day('2027-03-12'));
  });

  it('is never, for an event with no end, so nothing is paid before anyone knows it happened', () => {
    expect(releaseAt({ eventEndsAt: null, paidOn: null }, POLICY)).toBeNull();
  });
});

describe("one organiser's balance", () => {
  it('is empty with nothing on the ledger', () => {
    expect(summarise([], POLICY, NOW)).toEqual([]);
  });

  it('holds proceeds until their event has ended and its hold has run', () => {
    const rows: BalanceRow[] = [
      // Ended on the 10th: released on the 17th, so available.
      {
        currency: 'NPR',
        kind: 'SALE_PROCEEDS',
        amountMinor: 300_000n,
        eventEndsAt: day('2027-03-10'),
        paidOn: null,
      },
      // Ends on the 18th: held until the 25th.
      {
        currency: 'NPR',
        kind: 'SALE_PROCEEDS',
        amountMinor: 150_000n,
        eventEndsAt: day('2027-03-18'),
        paidOn: null,
      },
      // Next month: held until May.
      {
        currency: 'NPR',
        kind: 'SALE_PROCEEDS',
        amountMinor: 50_000n,
        eventEndsAt: day('2027-04-24'),
        paidOn: null,
      },
    ];

    expect(summarise(rows, POLICY, NOW)).toEqual([
      {
        currency: 'NPR',
        balanceMinor: 500_000n,
        availableMinor: 300_000n,
        heldMinor: 200_000n,
        nextReleaseAt: day('2027-03-25'),
        collectedMinor: 500_000n,
        boxOfficeFeesOwedMinor: 0n,
      },
    ]);
  });

  it('takes what the organiser owes off at once, held or not, so a payout never overpays', () => {
    const rows: BalanceRow[] = [
      {
        currency: 'NPR',
        kind: 'SALE_PROCEEDS',
        amountMinor: 100_000n,
        eventEndsAt: day('2027-03-10'),
        paidOn: null,
      },
      {
        currency: 'NPR',
        kind: 'BOX_OFFICE_FEE',
        amountMinor: -12_000n,
        eventEndsAt: null,
        paidOn: null,
      },
      {
        currency: 'NPR',
        kind: 'BOX_OFFICE_FEE_REVERSED',
        amountMinor: 2000n,
        eventEndsAt: null,
        paidOn: null,
      },
      { currency: 'NPR', kind: 'ADJUSTMENT', amountMinor: -500n, eventEndsAt: null, paidOn: null },
    ];

    expect(summarise(rows, POLICY, NOW)[0]).toMatchObject({
      balanceMinor: 89_500n,
      availableMinor: 89_500n,
      heldMinor: 0n,
      nextReleaseAt: null,
      boxOfficeFeesOwedMinor: 10_000n,
    });
  });
});

describe('a balance out of the ordinary', () => {
  it('can be below zero, when door sales owe more than Mela collected', () => {
    const rows: BalanceRow[] = [
      {
        currency: 'GBP',
        kind: 'BOX_OFFICE_FEE',
        amountMinor: -385n,
        eventEndsAt: null,
        paidOn: null,
      },
    ];

    expect(summarise(rows, POLICY, NOW)[0]).toMatchObject({
      balanceMinor: -385n,
      availableMinor: -385n,
      boxOfficeFeesOwedMinor: 385n,
    });
  });

  it('keeps each currency apart, in a fixed order', () => {
    const rows: BalanceRow[] = [
      {
        currency: 'NPR',
        kind: 'SALE_PROCEEDS',
        amountMinor: 1n,
        eventEndsAt: day('2027-03-01'),
        paidOn: null,
      },
      {
        currency: 'AUD',
        kind: 'BOX_OFFICE_FEE',
        amountMinor: -1n,
        eventEndsAt: null,
        paidOn: null,
      },
    ];

    expect(summarise(rows, POLICY, NOW).map(({ currency }) => currency)).toEqual(['AUD', 'NPR']);
  });

  it('holds proceeds whose event has no end at all', () => {
    const rows: BalanceRow[] = [
      {
        currency: 'NPR',
        kind: 'SALE_PROCEEDS',
        amountMinor: 1000n,
        eventEndsAt: null,
        paidOn: null,
      },
    ];

    expect(summarise(rows, POLICY, NOW)[0]).toMatchObject({
      availableMinor: 0n,
      heldMinor: 1000n,
      nextReleaseAt: null,
    });
  });
});

describe('money owed back to buyers (decision 622)', () => {
  it("holds a cancelled event's proceeds until its buyers have them back, whenever it would have ended", () => {
    const sold: BalanceRow = {
      currency: 'NPR',
      kind: 'SALE_PROCEEDS',
      amountMinor: 300_000n,
      eventEndsAt: day('2027-03-10'),
      paidOn: null,
      eventId: 'cancelled',
      eventCancelled: true,
    };
    const refunded = (amountMinor: bigint): BalanceRow => ({
      ...sold,
      kind: 'REFUND',
      amountMinor,
      eventEndsAt: null,
    });

    expect(summarise([sold], POLICY, NOW)).toMatchObject([
      { balanceMinor: 300_000n, heldMinor: 300_000n, availableMinor: 0n, nextReleaseAt: null },
    ]);
    expect(summarise([sold, refunded(-100_000n)], POLICY, NOW)).toMatchObject([
      { balanceMinor: 200_000n, heldMinor: 200_000n, availableMinor: 0n },
    ]);
    // Everyone refunded: nothing left to hold, and nothing taken from other events' money.
    expect(summarise([sold, refunded(-300_000n)], POLICY, NOW)).toMatchObject([
      { balanceMinor: 0n, heldMinor: 0n, availableMinor: 0n },
    ]);
  });

  it('keeps a refund still waiting to be sent out of what is available', () => {
    const rows: BalanceRow[] = [
      {
        currency: 'NPR',
        kind: 'SALE_PROCEEDS',
        amountMinor: 300_000n,
        eventEndsAt: day('2027-03-10'),
        paidOn: null,
      },
      {
        currency: 'NPR',
        kind: 'REFUND_PENDING',
        amountMinor: 50_000n,
        eventEndsAt: null,
        paidOn: null,
      },
    ];

    expect(summarise(rows, POLICY, NOW)).toMatchObject([
      { balanceMinor: 300_000n, heldMinor: 50_000n, availableMinor: 250_000n },
    ]);
  });
});
