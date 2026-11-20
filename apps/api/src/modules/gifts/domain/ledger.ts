import type {
  BookingStatus,
  EarlierGift,
  FamilyAccess,
  GiftMethod,
  GiftTotals,
} from '@mela/contracts';

/** What a gift's sealed text holds (decision 954): everything about it a stranger mustn't read. */
export type GiftContent = {
  giver: string;
  method: GiftMethod;
  amountMinor: number | null;
  note: string | null;
  /** The delegate who wrote it, by the name the host gave them; null for the host. */
  writer: string | null;
};

/** What a given gift's sealed text holds: the household the family gave to, and what. */
export type GivenContent = Omit<GiftContent, 'giver' | 'writer'> & { household: string };

/**
 * A function the family can write gifts for: one it has agreed, before its day or after. A hold
 * isn't agreed yet, and a cancelled function has no gift table, though its ledger stays readable.
 */
const WRITABLE_STATUSES = ['CONFIRMED', 'COMPLETED'] as const satisfies BookingStatus[];

export function isWritable(status: BookingStatus): boolean {
  return (WRITABLE_STATUSES as readonly BookingStatus[]).includes(status);
}

/**
 * Who may do what with the gifts (decision 951). `GIFT_TABLE` writes at the table and strikes its
 * own mistakes; `GIFTS` reads the ledger and its totals, and corrects or strikes any entry. The
 * host holds both, and alone keeps the family's book across its functions.
 */
export function mayWrite(access: FamilyAccess): boolean {
  return access.permissions.includes('GIFT_TABLE') || access.permissions.includes('GIFTS');
}

export function mayReadLedger(access: FamilyAccess): boolean {
  return access.permissions.includes('GIFTS');
}

/** The family's whole book: its other functions, what it gave, and erasing it (decision 956). */
export function keepsTheBook(access: FamilyAccess): boolean {
  return access.role === 'HOST';
}

/**
 * Whether the reader may strike an entry: anyone who reads the ledger, or whoever wrote it, by the
 * delegate's id (null for the host). A delegate the host removed and added again is a new row,
 * with no hand in what the old one wrote.
 */
export function mayStrike(
  access: FamilyAccess,
  readerId: string | null,
  writtenBy: string | null,
): boolean {
  return mayReadLedger(access) || (mayWrite(access) && readerId === writtenBy);
}

/**
 * A household's name as it is matched across the family's functions (decision 956): spacing,
 * Unicode form and Latin case aside, and nothing cleverer, so "Karki family" and "karki  Family"
 * meet and "Karki" and "Karkis" don't. The page says it matches by the name as written.
 */
export function householdKey(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en');
}

const DAY_MS = 86_400_000;
const WRITTEN_WITHIN_DAYS = 7;

/**
 * When an entry was written, by the phone's clock, kept within the week before it arrived: a phone
 * with its clock wrong can't date a gift next year, and a table offline all day still sorts true.
 */
export function writtenAtOf(claimed: Date, now: Date): Date {
  const earliest = now.getTime() - WRITTEN_WITHIN_DAYS * DAY_MS;

  return new Date(Math.min(Math.max(claimed.getTime(), earliest), now.getTime()));
}

type Counted = { giver: string; method: GiftMethod; amountMinor: number | null; struck: boolean };

/** What the live entries add up to; a struck one counts in nothing but `struck`. */
export function totalsOf(gifts: readonly Counted[]): GiftTotals {
  const totals: GiftTotals = {
    cashMinor: 0,
    qrMinor: 0,
    totalMinor: 0,
    gifts: 0,
    goods: 0,
    households: 0,
    struck: 0,
  };
  const households = new Set<string>();

  for (const gift of gifts) {
    if (gift.struck) {
      totals.struck += 1;
      continue;
    }

    totals.gifts += 1;
    households.add(householdKey(gift.giver));

    const amount = gift.amountMinor ?? 0;

    if (gift.method === 'CASH') {
      totals.cashMinor += amount;
    } else if (gift.method === 'QR') {
      totals.qrMinor += amount;
    } else {
      totals.goods += 1;
    }
  }

  totals.totalMinor = totals.cashMinor + totals.qrMinor;
  totals.households = households.size;

  return totals;
}

/** Something earlier, with the household it was from or to. */
export type EarlierFrom = EarlierGift & { household: string };

/** The newest first; a day nobody set goes last. */
const newestFirst = (a: EarlierGift, b: EarlierGift) => (b.on ?? '').localeCompare(a.on ?? '');

/** The family's earlier gifts with each household, keyed as `householdKey` matches them. */
export function earlierByHousehold(earlier: readonly EarlierFrom[]): Map<string, EarlierGift[]> {
  const byHousehold = new Map<string, EarlierGift[]>();

  for (const { household, ...gift } of earlier) {
    const key = householdKey(household);

    byHousehold.set(key, [...(byHousehold.get(key) ?? []), gift]);
  }

  for (const [key, gifts] of byHousehold) {
    byHousehold.set(key, gifts.toSorted(newestFirst));
  }

  return byHousehold;
}
