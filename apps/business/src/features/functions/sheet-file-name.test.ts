import { describe, expect, it } from '@jest/globals';

import { sheetFileName } from './sheet-file-name';

describe("a function sheet's file (decision 1000)", () => {
  it('is named for the family and the day, as the kitchen reads it in WhatsApp', () => {
    expect(sheetFileName({ familyName: 'Basnet family', date: '2026-11-22' })).toBe(
      'Basnet family 2026-11-22.pdf',
    );
    expect(sheetFileName({ familyName: 'श्रेष्ठ परिवार', date: '2026-11-24' })).toBe(
      'श्रेष्ठ परिवार 2026-11-24.pdf',
    );
    expect(sheetFileName({ familyName: 'K.C./Thapa: "family"', date: '2026-11-25' })).toBe(
      'K.C.Thapa family 2026-11-25.pdf',
    );
    expect(sheetFileName({ familyName: '///', date: '2026-11-25' })).toBe(
      'function 2026-11-25.pdf',
    );
  });
});
