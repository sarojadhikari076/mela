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

/** The messages a ledger's file is written with, by their keys under `gifts` in both apps. */
export type LedgerWordKey =
  | 'csv.giver'
  | 'csv.amount'
  | 'csv.method'
  | 'csv.note'
  | 'csv.day'
  | 'csv.time'
  | 'csv.writer'
  | 'csv.struck'
  | 'ledger.host'
  | 'table.struck'
  | 'form.methods.CASH'
  | 'form.methods.QR'
  | 'form.methods.GOODS';

type LedgerWhen = Pick<LedgerCsvWords, 'day' | 'time'>;

/** A ledger file's words from the app's own messages, and its day and time as the page writes them. */
export function ledgerCsvWords(
  say: (key: LedgerWordKey) => string,
  when: LedgerWhen,
): LedgerCsvWords {
  return {
    headers: [
      say('csv.giver'),
      say('csv.amount'),
      say('csv.method'),
      say('csv.note'),
      say('csv.day'),
      say('csv.time'),
      say('csv.writer'),
      say('csv.struck'),
    ],
    method: {
      CASH: say('form.methods.CASH'),
      QR: say('form.methods.QR'),
      GOODS: say('form.methods.GOODS'),
    },
    host: say('ledger.host'),
    struck: say('table.struck'),
    ...when,
  };
}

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
 * ones marked, amounts as whole rupees a spreadsheet can add. Built on the phone from the ledger
 * already on screen, in the browser or in Mela, so the file goes nowhere but the family's phone.
 */
export function ledgerCsv(entries: readonly GiftEntry[], words: LedgerCsvWords): string {
  const rows = [
    words.headers,
    // The ledger reads newest first; the file reads as the book was written.
    ...[...entries]
      .reverse()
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
