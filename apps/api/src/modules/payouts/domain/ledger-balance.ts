import type { LedgerKind } from '@mela/contracts';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How long proceeds wait before a payout may send them. Every organiser is new until slice 10's
 * policy says otherwise (doc 12, A3), and a new organiser is paid only once the event has happened
 * and its buyers have had time to complain, which is what protects them from a cancelled event.
 */
export type HoldPolicy = { daysAfterEventEnds: number };

export const NEW_ORGANISER_HOLD: HoldPolicy = { daysAfterEventEnds: 7 };

/** The ledger summed by currency, kind and, for proceeds, the end of the event they came from. */
export type BalanceRow = {
  currency: string;
  kind: LedgerKind;
  amountMinor: bigint;
  eventEndsAt: Date | null;
};

export type CurrencyBalance = {
  currency: string;
  balanceMinor: bigint;
  availableMinor: bigint;
  heldMinor: bigint;
  nextReleaseAt: Date | null;
  collectedMinor: bigint;
  boxOfficeFeesOwedMinor: bigint;
};

/** Null means held until somebody knows when the event ends. */
export function releaseAt(eventEndsAt: Date | null, policy: HoldPolicy): Date | null {
  return eventEndsAt === null
    ? null
    : new Date(eventEndsAt.getTime() + policy.daysAfterEventEnds * DAY_MS);
}

const empty = (currency: string): CurrencyBalance => ({
  currency,
  balanceMinor: 0n,
  availableMinor: 0n,
  heldMinor: 0n,
  nextReleaseAt: null,
  collectedMinor: 0n,
  boxOfficeFeesOwedMinor: 0n,
});

const earlier = (current: Date | null, candidate: Date | null) =>
  candidate !== null && (current === null || candidate < current) ? candidate : current;

/**
 * One balance per currency (decision 431: amounts in two currencies never add). Only proceeds are
 * ever held. Whatever the organiser owes, a door sale's fee or a correction, comes off what is
 * available at once, so a payout can't send money that a debit has already spoken for.
 */
export function summarise(
  rows: readonly BalanceRow[],
  policy: HoldPolicy,
  now: Date,
): CurrencyBalance[] {
  const byCurrency = new Map<string, CurrencyBalance>();

  for (const row of rows) {
    const balance = byCurrency.get(row.currency) ?? empty(row.currency);

    balance.balanceMinor += row.amountMinor;

    if (row.kind === 'SALE_PROCEEDS') {
      const release = releaseAt(row.eventEndsAt, policy);

      balance.collectedMinor += row.amountMinor;

      if (release === null || release > now) {
        balance.heldMinor += row.amountMinor;
        balance.nextReleaseAt = earlier(balance.nextReleaseAt, release);
      }
    }

    if (row.kind === 'BOX_OFFICE_FEE' || row.kind === 'BOX_OFFICE_FEE_REVERSED') {
      balance.boxOfficeFeesOwedMinor -= row.amountMinor;
    }

    byCurrency.set(row.currency, balance);
  }

  return [...byCurrency.values()]
    .map((balance) => ({ ...balance, availableMinor: balance.balanceMinor - balance.heldMinor }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
}
