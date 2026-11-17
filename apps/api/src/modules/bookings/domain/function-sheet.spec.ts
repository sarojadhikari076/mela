import { describe, expect, it } from 'vitest';

import { inFloorOrder, sheetFrom, type SheetPlaces } from './function-sheet.js';

const PLACES: SheetPlaces = {
  venueName: 'Utsav Party Palace',
  halls: [
    { id: 'hall-a', name: 'Shubha' },
    { id: 'hall-b', name: 'Mangal' },
  ],
  shifts: [
    { id: 'morning', name: 'Morning', startMinute: 600, endMinute: 900 },
    { id: 'evening', name: 'Evening', startMinute: 1020, endMinute: 1320 },
  ],
  packages: [{ id: 'standard', name: 'Standard', menu: ['Chicken choila', 'Sel roti'] }],
};

const ROW = {
  id: 'booking',
  status: 'CONFIRMED' as const,
  familyName: 'Shrestha family',
  familyPhone: '+9779841000001',
  occasion: 'WEDDING' as const,
  guests: 280,
  notes: 'Mandap on the garden side.',
  hallId: 'hall-a',
  shiftId: 'evening',
  date: '2026-11-28',
  agreed: {
    lines: [
      { kind: 'PLATES' as const, name: 'Standard', quantity: 300, unitMinor: 1, amountMinor: 300 },
      { kind: 'ADD_ON' as const, name: 'Stage', quantity: 1, unitMinor: 1, amountMinor: 1 },
      { kind: 'DISCOUNT' as const, name: 'Discount', quantity: 1, unitMinor: -1, amountMinor: -1 },
    ],
    plates: 300,
    hallIncluded: true,
    packageId: 'standard',
  },
};

const OPEN = { phone: true, balanceDue: null };

describe('sheetFrom', () => {
  it('takes the plates, the package’s menu and the add-ons from what the family agreed', () => {
    expect(sheetFrom(ROW, PLACES, OPEN)).toMatchObject({
      venueName: 'Utsav Party Palace',
      hallName: 'Shubha',
      shiftName: 'Evening',
      startMinute: 1020,
      endMinute: 1320,
      plates: 300,
      package: { name: 'Standard', menu: ['Chicken choila', 'Sel roti'] },
      addOns: [{ name: 'Stage', quantity: 1 }],
      familyPhone: '+9779841000001',
    });
  });

  it('falls back to the guests expected, with no package, before a quote is agreed', () => {
    expect(sheetFrom({ ...ROW, agreed: null }, PLACES, OPEN)).toMatchObject({
      plates: 280,
      package: null,
      addOns: [],
      hallIncluded: true,
    });
  });

  it('keeps the guests for a hall let alone, which has no plates', () => {
    const hallAlone = { ...ROW.agreed, lines: [], plates: 0, hallIncluded: true, packageId: null };

    expect(sheetFrom({ ...ROW, agreed: hallAlone }, PLACES, OPEN)).toMatchObject({
      plates: 280,
      package: null,
    });
  });

  it('leaves the number off for a reader who may not see it', () => {
    expect(sheetFrom(ROW, PLACES, { phone: false, balanceDue: null }).familyPhone).toBeNull();
  });

  it('keeps a package’s name when the card no longer has it, with no menu to show', () => {
    expect(sheetFrom(ROW, { ...PLACES, packages: [] }, OPEN).package).toEqual({
      name: 'Standard',
      menu: [],
    });
  });
});

describe('inFloorOrder', () => {
  it('puts a day’s functions by shift, then hall, as the venue orders them', () => {
    const sheets = [
      sheetFrom({ ...ROW, id: 'b-evening' }, PLACES, OPEN),
      sheetFrom({ ...ROW, id: 'b-morning', hallId: 'hall-b', shiftId: 'morning' }, PLACES, OPEN),
      sheetFrom({ ...ROW, id: 'a-morning', shiftId: 'morning' }, PLACES, OPEN),
    ];

    expect(inFloorOrder(sheets, PLACES).map(({ bookingId }) => bookingId)).toEqual([
      'a-morning',
      'b-morning',
      'b-evening',
    ]);
  });
});
