import type { GiftEntry } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { ledgerCsv, type LedgerCsvWords } from './ledger-csv.js';

const words: LedgerCsvWords = {
  headers: ['Household', 'Amount', 'How', 'Note', 'Day', 'Time', 'Written by', 'Struck'],
  method: { CASH: 'Cash', QR: 'QR', GOODS: 'In kind' },
  host: 'The host',
  struck: 'Struck',
  day: (iso) => iso.slice(0, 10),
  time: (iso) => iso.slice(11, 16),
};

const entry = (change: Partial<GiftEntry>): GiftEntry => ({
  id: 'a',
  key: 'k',
  giver: 'Karki family',
  method: 'CASH',
  amountMinor: 500_100,
  note: null,
  writtenAt: '2026-12-05T13:42:00.000Z',
  writer: null,
  struck: false,
  earlier: null,
  ...change,
});

describe('the ledger as a spreadsheet', () => {
  it('lists the oldest first under the page’s own headings, with whole rupees', () => {
    const csv = ledgerCsv(
      [
        entry({
          giver: 'Thapa family',
          method: 'QR',
          amountMinor: 1_000_100,
          writer: 'Lekhak Dai',
        }),
        entry({}),
      ],
      words,
    );

    expect(csv.split('\r\n')).toEqual([
      '\uFEFFHousehold,Amount,How,Note,Day,Time,Written by,Struck',
      'Karki family,5001,Cash,,2026-12-05,13:42,The host,',
      'Thapa family,10001,QR,,2026-12-05,13:42,Lekhak Dai,',
      '',
    ]);
  });

  it('marks a struck entry and leaves a gift in kind’s amount empty', () => {
    const [, row] = ledgerCsv(
      [entry({ method: 'GOODS', amountMinor: null, note: 'A gold ring', struck: true })],
      words,
    ).split('\r\n');

    expect(row).toBe('Karki family,,In kind,A gold ring,2026-12-05,13:42,The host,Struck');
  });

  it('disarms a formula and quotes a comma, whatever a writer typed', () => {
    const [, row] = ledgerCsv(
      [entry({ giver: '=HYPERLINK("x")', note: 'Rice, and a shawl' })],
      words,
    ).split('\r\n');

    expect(row).toBe(
      `"'=HYPERLINK(""x"")",5001,Cash,"Rice, and a shawl",2026-12-05,13:42,The host,`,
    );
  });

  it('keeps Devanagari as written', () => {
    expect(ledgerCsv([entry({ giver: 'कार्की परिवार' })], words)).toContain('कार्की परिवार,5001');
  });
});
