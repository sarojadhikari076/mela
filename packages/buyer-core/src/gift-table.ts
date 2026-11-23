import {
  GIFT_TABLE_OFFLINE_HOURS,
  MAX_GIFT_MINOR,
  MAX_GIFT_OPS,
  type BookingOccasion,
  type GiftInput,
  type GiftMethod,
  type GiftOp,
  type GiftOpsResult,
} from '@mela/contracts';

/**
 * The gift table's book on a phone (P2d, decisions 952 and 953), the storefront's and Mela's
 * alike: every gift written there, kept sealed on the phone until Mela has it, and after, so the
 * writer can see what they wrote
 * and strike a mistake. What still has to be sent is read from the entries themselves, never kept
 * beside them, so the two can't disagree: an entry Mela hasn't acknowledged is a write, and a
 * strike asked for on one it has is a strike.
 */

/** What the writer typed: who gave, how much, how, and a note. */
export type GiftFields = Pick<GiftInput, 'giver' | 'method' | 'amountMinor' | 'note'>;

export type TableEntry = GiftFields & {
  key: string;
  writtenAt: string;
  /** Mela has it. */
  isSent: boolean;
  /** A strike asked for here: waiting to be sent, done, or refused (someone else's entry). */
  strike: null | 'WAITING' | 'DONE' | 'REFUSED';
};

/** The function, as the table shows it with no signal. */
export type TableFunction = {
  familyName: string;
  venueName: string;
  date: string | null;
  occasion: BookingOccasion;
};

export type TableBook = {
  bookingId: string;
  /** The number whose proof wrote these, digits only: another number's proof can't send them. */
  writer: string;
  function: TableFunction;
  /** The last time Mela answered this table, which the offline window counts from. */
  reachedAt: string;
  /** Newest first. */
  entries: TableEntry[];
};

/** The number a proof was made for, digits only: second in `<ends>.<digits>[.<proved>].<tag>`. */
export const proofNumber = (token: string) => token.split('.')[1] ?? '';

export function writeEntry(book: TableBook, fields: GiftFields, key: string, now: Date): TableBook {
  const entry: TableEntry = {
    ...fields,
    key,
    writtenAt: now.toISOString(),
    isSent: false,
    strike: null,
  };

  return { ...book, entries: [entry, ...book.entries] };
}

/** An entry Mela hasn't got yet is still the writer's to change or take back. */
export function changeWaiting(book: TableBook, key: string, fields: GiftFields): TableBook {
  return {
    ...book,
    entries: book.entries.map((entry) =>
      entry.key === key && !entry.isSent ? { ...entry, ...fields } : entry,
    ),
  };
}

export function dropWaiting(book: TableBook, key: string): TableBook {
  return {
    ...book,
    entries: book.entries.filter((entry) => entry.key !== key || entry.isSent),
  };
}

/** A mistake Mela has already got is struck, as in a paper book, never rewritten. */
export function strikeSent(book: TableBook, key: string): TableBook {
  return {
    ...book,
    entries: book.entries.map((entry) =>
      entry.key === key && entry.isSent && entry.strike === null
        ? { ...entry, strike: 'WAITING' }
        : entry,
    ),
  };
}

/** What a writer does to the book on their phone, before anything is sent. */
export type TableChange =
  | { kind: 'write'; fields: GiftFields; key: string; at: Date }
  | { kind: 'change'; key: string; fields: GiftFields }
  | { kind: 'drop'; key: string }
  | { kind: 'strike'; key: string };

/** The book after one change, by the rules above: the storefront's table and Mela's alike. */
export function applyTableChange(book: TableBook, change: TableChange): TableBook {
  switch (change.kind) {
    case 'write':
      return writeEntry(book, change.fields, change.key, change.at);
    case 'change':
      return changeWaiting(book, change.key, change.fields);
    case 'drop':
      return dropWaiting(book, change.key);
    case 'strike':
      return strikeSent(book, change.key);
  }
}

/** What is still to send, the oldest first, as much as one send carries. */
export function waitingOps(book: TableBook): GiftOp[] {
  // Newest first on the phone, so a copy turned round sends the oldest first.
  const writes = [...book.entries]
    .reverse()
    .filter(({ isSent }) => !isSent)
    .map(({ key, giver, method, amountMinor, note, writtenAt }): GiftOp => ({
      op: 'WRITE',
      key,
      giver,
      method,
      amountMinor,
      note,
      writtenAt,
    }));
  const strikes = book.entries
    .filter(({ isSent, strike }) => isSent && strike === 'WAITING')
    .map(({ key }): GiftOp => ({ op: 'STRIKE', key }));

  return [...writes, ...strikes].slice(0, MAX_GIFT_OPS);
}

export const waitingCount = (book: TableBook) =>
  book.entries.filter(({ isSent, strike }) => !isSent || strike === 'WAITING').length;

/** What Mela said about each: a write it has, a strike done, or a strike it refused. */
export function acknowledge(book: TableBook, { results }: GiftOpsResult, now: Date): TableBook {
  const outcomes = new Map(results.map(({ key, outcome }) => [key, outcome]));

  return {
    ...book,
    reachedAt: now.toISOString(),
    entries: book.entries.map((entry) => {
      const outcome = outcomes.get(entry.key);

      if (outcome === undefined) {
        return entry;
      }

      if (!entry.isSent) {
        return outcome === 'WRITTEN' ? { ...entry, isSent: true } : entry;
      }

      if (entry.strike === 'WAITING') {
        return { ...entry, strike: outcome === 'REFUSED' ? 'REFUSED' : 'DONE' };
      }

      return entry;
    }),
  };
}

const HOUR_MS = 3_600_000;

/**
 * Whether the table may keep writing with no signal: for twelve hours from the last time Mela
 * answered it, as the door app's offline limit runs from its last answer. A phone left in a drawer
 * for a week opens to a code, not to an old function.
 */
export function isWithinOfflineWindow(book: TableBook, now: Date): boolean {
  return now.getTime() - Date.parse(book.reachedAt) <= GIFT_TABLE_OFFLINE_HOURS * HOUR_MS;
}

const NEPALI_DIGITS = '०१२३४५६७८९';

/**
 * Whole rupees as typed, in either script and with or without commas, as minor units; null for
 * anything that isn't an amount a gift can be. "5,001", "५००१" and " 5001 " are all Rs 5,001.
 */
export function rupeesTyped(text: string): number | null {
  const western = text
    .trim()
    .replace(/[०-९]/gu, (digit) => String(NEPALI_DIGITS.indexOf(digit)))
    .replaceAll(',', '');

  if (!/^\d{1,8}$/.test(western)) {
    return null;
  }

  const minor = Number(western) * 100;

  return minor >= 100 && minor <= MAX_GIFT_MINOR ? minor : null;
}

type TypedGift = Pick<GiftFields, 'giver' | 'amountMinor' | 'note'> & { method: GiftMethod };

/** Whether the typed fields make a gift: an amount for cash and QR, a note for a gift in kind. */
export function isComplete(fields: TypedGift): boolean {
  if (fields.giver.trim() === '') {
    return false;
  }

  return fields.method === 'GOODS'
    ? fields.note !== null && fields.note.trim() !== ''
    : fields.amountMinor !== null;
}
