import { MAX_GIFT_OPS } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import {
  acknowledge,
  applyTableChange,
  changeWaiting,
  dropWaiting,
  isComplete,
  isWithinOfflineWindow,
  proofNumber,
  rupeesTyped,
  strikeSent,
  waitingCount,
  waitingOps,
  writeEntry,
  type TableBook,
} from './gift-table.js';

const NOW = new Date('2026-12-05T13:00:00.000Z');

const empty: TableBook = {
  bookingId: 'b1',
  writer: '9779841000001',
  function: {
    familyName: 'Shrestha family',
    venueName: 'Utsav',
    date: '2026-12-15',
    occasion: 'WEDDING',
  },
  reachedAt: NOW.toISOString(),
  entries: [],
};

const cash = (giver: string, rupees = 5_001) => ({
  giver,
  method: 'CASH' as const,
  amountMinor: rupees * 100,
  note: null,
});

function written(...givers: string[]): TableBook {
  return givers.reduce(
    (book, giver, index) =>
      writeEntry(book, cash(giver), `k${String(index)}`, new Date(NOW.getTime() + index * 60_000)),
    empty,
  );
}

describe('the gift table’s book on this phone', () => {
  it('lists the newest first, and sends the oldest first', () => {
    const book = written('Karki', 'Thapa', 'Rai');

    expect(book.entries.map(({ giver }) => giver)).toEqual(['Rai', 'Thapa', 'Karki']);
    expect(waitingOps(book).map(({ key }) => key)).toEqual(['k0', 'k1', 'k2']);
    expect(waitingCount(book)).toBe(3);
  });

  it('lets an entry Mela hasn’t got be changed or taken back, and nothing it has', () => {
    let book = written('Karki', 'Thapa');

    book = acknowledge(book, { results: [{ key: 'k0', outcome: 'WRITTEN' }] }, NOW);
    book = changeWaiting(book, 'k1', cash('Thapa family', 10_001));
    book = changeWaiting(book, 'k0', cash('Someone else'));

    expect(book.entries.map(({ giver, amountMinor }) => [giver, amountMinor])).toEqual([
      ['Thapa family', 1_000_100],
      ['Karki', 500_100],
    ]);
    expect(dropWaiting(dropWaiting(book, 'k1'), 'k0').entries.map(({ key }) => key)).toEqual([
      'k0',
    ]);
  });

  it('strikes only what Mela has, and sends the strike after the writes', () => {
    let book = acknowledge(written('Karki'), { results: [{ key: 'k0', outcome: 'WRITTEN' }] }, NOW);

    book = writeEntry(strikeSent(book, 'k0'), cash('Rai'), 'k9', NOW);

    expect(waitingOps(book)).toEqual([
      expect.objectContaining({ op: 'WRITE', key: 'k9' }),
      { op: 'STRIKE', key: 'k0' },
    ]);
    // An entry still waiting can't be struck; it is taken back instead.
    expect(strikeSent(book, 'k9')).toEqual(book);
  });

  it('marks what Mela answered, a refused strike included, and when it last answered', () => {
    let book = acknowledge(
      written('Karki', 'Thapa'),
      {
        results: [
          { key: 'k0', outcome: 'WRITTEN' },
          { key: 'k1', outcome: 'WRITTEN' },
        ],
      },
      NOW,
    );

    book = strikeSent(strikeSent(book, 'k0'), 'k1');

    const later = new Date('2026-12-05T14:00:00.000Z');
    const answered = acknowledge(
      book,
      {
        results: [
          { key: 'k1', outcome: 'STRUCK' },
          { key: 'k0', outcome: 'REFUSED' },
        ],
      },
      later,
    );

    expect(answered.entries.map(({ strike }) => strike)).toEqual(['DONE', 'REFUSED']);
    expect(answered.reachedAt).toBe(later.toISOString());
    expect(waitingOps(answered)).toEqual([]);
  });

  it('sends no more than one send carries at a time', () => {
    const many = written(
      ...Array.from({ length: MAX_GIFT_OPS + 5 }, (_, index) => `H${String(index)}`),
    );

    expect(waitingOps(many)).toHaveLength(MAX_GIFT_OPS);
    expect(waitingCount(many)).toBe(MAX_GIFT_OPS + 5);
  });

  it('keeps writing with no signal for twelve hours from Mela’s last answer', () => {
    expect(isWithinOfflineWindow(empty, new Date('2026-12-06T00:59:00.000Z'))).toBe(true);
    expect(isWithinOfflineWindow(empty, new Date('2026-12-06T01:01:00.000Z'))).toBe(false);
  });

  it('reads the number a proof was made for', () => {
    expect(proofNumber('1765000000.9779841000001.tag')).toBe('9779841000001');
  });
});

describe('what the writer types', () => {
  it('reads whole rupees in either script, with or without commas', () => {
    expect(['5001', '5,001', ' ५००१ ', '१०,००१'].map(rupeesTyped)).toEqual([
      500_100, 500_100, 500_100, 1_000_100,
    ]);
  });

  it('refuses what isn’t an amount a gift can be', () => {
    expect(['', '0', '50.5', '-10', 'abc', '100000001'].map(rupeesTyped)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  it('needs an amount for cash and QR, and a note for a gift in kind', () => {
    expect(isComplete(cash('Karki'))).toBe(true);
    expect(isComplete({ ...cash('Karki'), amountMinor: null })).toBe(false);
    expect(
      isComplete({ giver: 'Karki', method: 'GOODS', amountMinor: null, note: 'A gold ring' }),
    ).toBe(true);
    expect(isComplete({ giver: 'Karki', method: 'GOODS', amountMinor: null, note: ' ' })).toBe(
      false,
    );
    expect(isComplete({ ...cash(' '), amountMinor: 100 })).toBe(false);
  });
});

describe('a change to the book, as either app makes it', () => {
  it('writes, changes, takes back and strikes by the same rules as each step alone', () => {
    let book = applyTableChange(empty, {
      kind: 'write',
      fields: cash('Karki'),
      key: 'k1',
      at: NOW,
    });

    book = applyTableChange(book, { kind: 'change', key: 'k1', fields: cash('Karki', 10_001) });
    expect(book.entries[0]?.amountMinor).toBe(1_000_100);

    book = applyTableChange(book, { kind: 'drop', key: 'k1' });
    expect(book.entries).toEqual([]);

    const sent = acknowledge(
      written('Thapa'),
      { results: [{ key: 'k0', outcome: 'WRITTEN' }] },
      NOW,
    );

    expect(applyTableChange(sent, { kind: 'strike', key: 'k0' }).entries[0]?.strike).toBe(
      'WAITING',
    );
  });
});
