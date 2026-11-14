import type { LedgerKind } from '@mela/contracts';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How long proceeds wait before a payout may send them (decision 466). A new organiser is paid only
 * once the event has happened and its buyers have had time to complain, which is what protects
 * them from a cancelled event; one Mela trusts is paid a few days after each sale.
 */
export type HoldPolicy = { basis: 'EVENT_END' | 'PAYMENT'; days: number };

/**
 * The ledger summed by currency, kind and, for proceeds, the event they came from and the day they
 * were paid, which between them decide their hold.
 *
 * Two kinds of row are not money that has moved. `REFUND_PENDING` is refunds asked for and not yet
 * sent, which a payout must not spend (it never counts towards the balance). And a cancelled
 * event's proceeds and refunds come with its id, so they are held together until the buyers have
 * their money back, however long ago the event would have ended.
 */
export type BalanceRow = {
  currency: string;
  kind: LedgerKind | 'REFUND_PENDING';
  amountMinor: bigint;
  eventEndsAt: Date | null;
  paidOn: Date | null;
  eventId?: string | null;
  eventCancelled?: boolean;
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

type Releasable = { eventEndsAt: Date | null; paidOn: Date | null };

/** Null means held until somebody knows when the event ends, or when it was paid. */
export function releaseAt({ eventEndsAt, paidOn }: Releasable, policy: HoldPolicy): Date | null {
  const from = policy.basis === 'EVENT_END' ? eventEndsAt : paidOn;

  return from === null ? null : new Date(from.getTime() + policy.days * DAY_MS);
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

const BOX_OFFICE_KINDS: ReadonlySet<BalanceRow['kind']> = new Set([
  'BOX_OFFICE_FEE',
  'BOX_OFFICE_FEE_REVERSED',
  'BOX_OFFICE_FEE_PAID',
]);

/** A cancelled event's proceeds and refunds, which are held together (decision 622). */
const isCancelledEventMoney = (row: BalanceRow) =>
  row.eventCancelled === true && (row.kind === 'SALE_PROCEEDS' || row.kind === 'REFUND');

type Tally = {
  byCurrency: Map<string, CurrencyBalance>;
  /** What each cancelled event still has of its buyers' money, by currency and event. */
  cancelled: Map<string, { currency: string; netMinor: bigint }>;
  policy: HoldPolicy;
  now: Date;
};

/** Proceeds wait for their hold; whatever the organiser owes comes off at once. */
function addLedgerRow(balance: CurrencyBalance, row: BalanceRow, { policy, now }: Tally): void {
  balance.balanceMinor += row.amountMinor;

  if (row.kind === 'SALE_PROCEEDS') {
    balance.collectedMinor += row.amountMinor;
  }

  if (row.kind === 'SALE_PROCEEDS' && !isCancelledEventMoney(row)) {
    const release = releaseAt(row, policy);

    if (release === null || release > now) {
      balance.heldMinor += row.amountMinor;
      balance.nextReleaseAt = earlier(balance.nextReleaseAt, release);
    }
  }

  if (BOX_OFFICE_KINDS.has(row.kind)) {
    balance.boxOfficeFeesOwedMinor -= row.amountMinor;
  }
}

function addRow(tally: Tally, row: BalanceRow): void {
  const balance = tally.byCurrency.get(row.currency) ?? empty(row.currency);

  tally.byCurrency.set(row.currency, balance);

  // Not a ledger row: a refund still to be sent, which only keeps money from being paid out.
  if (row.kind === 'REFUND_PENDING') {
    balance.heldMinor += row.amountMinor;
    return;
  }

  addLedgerRow(balance, row, tally);

  if (isCancelledEventMoney(row)) {
    const key = `${row.currency}:${row.eventId ?? ''}`;
    const event = tally.cancelled.get(key) ?? { currency: row.currency, netMinor: 0n };

    event.netMinor += row.amountMinor;
    tally.cancelled.set(key, event);
  }
}

/**
 * One balance per currency (decision 431: amounts in two currencies never add). Only proceeds are
 * ever held, and refunds still to be sent. Whatever the organiser owes, a door sale's fee or a
 * correction, comes off what is available at once, so a payout can't send money that a debit has
 * already spoken for. A cancelled event's proceeds stay held, net of what its buyers have had back,
 * until nothing of theirs is left (decision 622).
 */
export function summarise(
  rows: readonly BalanceRow[],
  policy: HoldPolicy,
  now: Date,
): CurrencyBalance[] {
  const tally: Tally = { byCurrency: new Map(), cancelled: new Map(), policy, now };

  for (const row of rows) {
    addRow(tally, row);
  }

  for (const { currency, netMinor } of tally.cancelled.values()) {
    const balance = tally.byCurrency.get(currency);

    if (balance && netMinor > 0n) {
      balance.heldMinor += netMinor;
    }
  }

  return [...tally.byCurrency.values()]
    .map((balance) => ({ ...balance, availableMinor: balance.balanceMinor - balance.heldMinor }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
}
