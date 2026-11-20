import { startsLikeFormula, type GiftEntry, type GiftMethod } from '@mela/contracts';

/** The words a ledger's file is written in: the page's own, so a Nepali family gets Nepali. */
export type LedgerCsvWords = {
  headers: readonly [
    giver: string,
    amount: string,
    method: string,
    note: string,
    day: string,
    time: string,
    writer: string,
    struck: string,
  ];
  method: Record<GiftMethod, string>;
  host: string;
  struck: string;
  /** The day and time a gift was written, as the page shows them. */
  day: (iso: string) => string;
  time: (iso: string) => string;
};

/** Excel reads a file as UTF-8 only with this mark first, and Devanagari is nothing without it. */
const BYTE_ORDER_MARK = '\uFEFF';

/** One cell: a formula's first character disarmed, and quoted when it holds a comma or a quote. */
function cell(value: string | number): string {
  const text = String(value);
  const safe = startsLikeFormula(text) ? `'${text}` : text;

  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/**
 * The function's ledger as a spreadsheet (decision 957), the family's own copy: every entry, struck
 * ones marked, amounts as whole rupees a spreadsheet can add. Built in the browser from the ledger
 * already on the page, so the file goes nowhere but the family's phone.
 */
export function ledgerCsv(entries: readonly GiftEntry[], words: LedgerCsvWords): string {
  const rows = [
    words.headers,
    ...entries
      .toReversed()
      .map((entry) => [
        entry.giver,
        entry.amountMinor === null ? '' : entry.amountMinor / 100,
        words.method[entry.method],
        entry.note ?? '',
        words.day(entry.writtenAt),
        words.time(entry.writtenAt),
        entry.writer ?? words.host,
        entry.struck ? words.struck : '',
      ]),
  ];

  return `${BYTE_ORDER_MARK}${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}
