import { describe, expect, it } from 'vitest';

import { movedCeremonies, shiftDate, templatedCeremonies } from './ceremony-dates.js';

describe('a function’s ceremonies and its day (doc 24)', () => {
  it('dates a wedding’s five from its day, across the end of a month', () => {
    expect(templatedCeremonies('WEDDING', '2026-12-01')).toEqual([
      { kind: 'TILAK', date: '2026-11-29', position: 0 },
      { kind: 'MEHENDI', date: '2026-11-30', position: 1 },
      { kind: 'JANTI', date: '2026-12-01', position: 2 },
      { kind: 'WEDDING', date: '2026-12-01', position: 3 },
      { kind: 'RECEPTION', date: '2026-12-02', position: 4 },
    ]);
  });

  it('leaves them undated while the function has no day', () => {
    expect(templatedCeremonies('PASNI', null).map(({ date }) => date)).toEqual([null, null]);
  });

  it('moves every dated ceremony as far as the function moved', () => {
    const ceremonies = [
      { id: 'mehendi', kind: 'MEHENDI', date: '2026-11-30' },
      { id: 'wedding', kind: 'WEDDING', date: '2026-12-01' },
    ] as const;

    expect(movedCeremonies('WEDDING', ceremonies, '2026-12-01', '2027-01-15')).toEqual([
      { id: 'mehendi', date: '2027-01-14' },
      { id: 'wedding', date: '2027-01-15' },
    ]);
  });

  it('dates the undated from the template once there is a day, and keeps dated ones', () => {
    const ceremonies = [
      { id: 'tilak', kind: 'TILAK', date: null },
      { id: 'mine', kind: 'OTHER', date: '2026-12-20' },
    ] as const;

    expect(movedCeremonies('WEDDING', ceremonies, null, '2026-12-01')).toEqual([
      { id: 'tilak', date: '2026-11-29' },
    ]);
    expect(movedCeremonies('WEDDING', ceremonies, '2026-12-01', null)).toEqual([]);
  });

  it('counts days across a leap day', () => {
    expect(shiftDate('2028-02-28', 2)).toBe('2028-03-01');
  });
});
