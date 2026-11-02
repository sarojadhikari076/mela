import { describe, expect, it } from 'vitest';

import { toCsv, toCsvCell } from './csv.js';

describe('toCsv', () => {
  it('quotes what would break a row', () => {
    expect(toCsvCell('Smith, Ann')).toBe('"Smith, Ann"');
    expect(toCsvCell('She said "hi"')).toBe('"She said ""hi"""');
    expect(toCsvCell('two\nlines')).toBe('"two\nlines"');
  });

  it.each(['=1+1', '+44', '-5', '@SUM(A1)'])('stops a spreadsheet running %s', (value) => {
    expect(toCsvCell(value).startsWith("'")).toBe(true);
  });

  it('leaves plain values alone, and ends each line the way spreadsheets expect', () => {
    expect(
      toCsv([
        ['code', 'used'],
        ['VIP-AAAA', 3],
      ]),
    ).toBe('code,used\r\nVIP-AAAA,3\r\n');
  });
});
