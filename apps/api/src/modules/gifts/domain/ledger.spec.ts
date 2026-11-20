import type { FamilyAccess } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import {
  earlierByHousehold,
  householdKey,
  isWritable,
  keepsTheBook,
  mayReadLedger,
  mayStrike,
  mayWrite,
  totalsOf,
  writtenAtOf,
} from './ledger.js';

const host: FamilyAccess = {
  role: 'HOST',
  name: null,
  permissions: ['MONEY', 'GIFT_TABLE', 'GIFTS'],
};
const writer: FamilyAccess = { role: 'DELEGATE', name: 'Lekhak dai', permissions: ['GIFT_TABLE'] };
const keeper: FamilyAccess = { role: 'DELEGATE', name: 'Anish', permissions: ['GIFTS'] };
const aunt: FamilyAccess = { role: 'DELEGATE', name: 'Sunita', permissions: ['MONEY'] };

describe('who may do what with the gifts (decision 951)', () => {
  it('lets the table write, and only the ledger read', () => {
    expect([host, writer, keeper, aunt].map(mayWrite)).toEqual([true, true, true, false]);
    expect([host, writer, keeper, aunt].map(mayReadLedger)).toEqual([true, false, true, false]);
  });

  it('keeps the family’s book across functions for the host alone, whatever a delegate holds', () => {
    expect([host, writer, keeper, aunt].map(keepsTheBook)).toEqual([true, false, false, false]);
  });

  it('lets a writer strike only what they wrote, and the ledger’s readers anything', () => {
    expect(mayStrike(writer, 'writer-1', 'writer-1')).toBe(true);
    expect(mayStrike(writer, 'writer-1', 'writer-2')).toBe(false);
    expect(mayStrike(writer, 'writer-1', null)).toBe(false);
    expect(mayStrike(keeper, 'keeper-1', 'writer-2')).toBe(true);
    expect(mayStrike(host, null, 'writer-2')).toBe(true);
  });

  it('never lets someone without a gift permission strike, even an entry with their id', () => {
    expect(mayStrike(aunt, 'aunt-1', 'aunt-1')).toBe(false);
  });

  it('writes on an agreed function only, before its day or after', () => {
    expect(
      ['ENQUIRY', 'HELD', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((status) =>
        isWritable(status as Parameters<typeof isWritable>[0]),
      ),
    ).toEqual([false, false, true, true, false]);
  });
});

describe('a household’s name across functions (decision 956)', () => {
  it('matches the name as written, spacing, case and Unicode form aside', () => {
    expect(householdKey('  Karki   Family ')).toBe(householdKey('karki family'));
    expect(householdKey('कार्की परिवार')).toBe(householdKey('कार्की  परिवार'));
    expect(householdKey('Café Thapa')).toBe(householdKey('Café thapa'));
  });

  it('matches nothing cleverer, so a different spelling stays a different household', () => {
    expect(householdKey('Karki')).not.toBe(householdKey('Karkis'));
  });
});

describe('the totals', () => {
  it('add cash and QR side by side, count gifts in kind and households, and leave struck out', () => {
    expect(
      totalsOf([
        { giver: 'Karki family', method: 'CASH', amountMinor: 500_100, struck: false },
        { giver: 'karki  family', method: 'QR', amountMinor: 1_000_100, struck: false },
        { giver: 'Thapa family', method: 'GOODS', amountMinor: null, struck: false },
        { giver: 'Rai family', method: 'CASH', amountMinor: 200_100, struck: true },
      ]),
    ).toEqual({
      cashMinor: 500_100,
      qrMinor: 1_000_100,
      totalMinor: 1_500_200,
      gifts: 3,
      goods: 1,
      households: 2,
      struck: 1,
    });
  });

  it('are all nought for an empty ledger', () => {
    expect(totalsOf([])).toEqual({
      cashMinor: 0,
      qrMinor: 0,
      totalMinor: 0,
      gifts: 0,
      goods: 0,
      households: 0,
      struck: 0,
    });
  });
});

describe('when an entry was written', () => {
  const now = new Date('2026-12-05T18:00:00.000Z');

  it('keeps the phone’s clock within the week before it arrived', () => {
    expect(writtenAtOf(new Date('2026-12-05T15:30:00.000Z'), now)).toEqual(
      new Date('2026-12-05T15:30:00.000Z'),
    );
    expect(writtenAtOf(new Date('2027-06-01T00:00:00.000Z'), now)).toEqual(now);
    expect(writtenAtOf(new Date('2020-01-01T00:00:00.000Z'), now)).toEqual(
      new Date('2026-11-28T18:00:00.000Z'),
    );
  });
});

describe('earlier gifts by household', () => {
  it('gathers each household’s gifts under its name, newest first, and an undated one last', () => {
    const byHousehold = earlierByHousehold([
      {
        household: 'Karki family',
        kind: 'RECEIVED',
        method: 'CASH',
        amountMinor: 500_100,
        on: '2025-02-10',
        occasion: 'BRATABANDHA',
        note: null,
      },
      {
        household: 'karki family',
        kind: 'GIVEN',
        method: 'QR',
        amountMinor: 1_000_100,
        on: '2026-01-20',
        occasion: null,
        note: 'Their son’s wedding',
      },
      {
        household: 'Karki family',
        kind: 'RECEIVED',
        method: 'CASH',
        amountMinor: 100_100,
        on: null,
        occasion: 'PASNI',
        note: null,
      },
      {
        household: 'Thapa family',
        kind: 'GIVEN',
        method: 'GOODS',
        amountMinor: null,
        on: '2025-11-02',
        occasion: null,
        note: 'A gold ring',
      },
    ]);

    expect(byHousehold.get(householdKey('KARKI FAMILY'))?.map(({ on }) => on)).toEqual([
      '2026-01-20',
      '2025-02-10',
      null,
    ]);
    expect(byHousehold.get(householdKey('Thapa family'))).toHaveLength(1);
    expect(byHousehold.get(householdKey('Rai family'))).toBeUndefined();
  });
});
