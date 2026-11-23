import { describe, expect, it } from 'vitest';

import { describeFee, parsePercent } from './fee-terms.js';

describe('describeFee', () => {
  it('reads a fee as staff and organisers would say it', () => {
    expect(describeFee({ percentBp: 150, fixedMinor: 35, capMinor: 500 }, 'GBP')).toBe(
      '1.5% + £0.35, at most £5.00 a ticket',
    );
  });

  it('leaves out a fixed part of nothing', () => {
    expect(describeFee({ percentBp: 500, fixedMinor: 0, capMinor: 100_000 }, 'NPR')).toMatch(
      /^5%, at most /,
    );
  });
});

describe('parsePercent', () => {
  it('reads a percentage into basis points without a float', () => {
    expect(parsePercent('1.25')).toBe(125);
    expect(parsePercent('3')).toBe(300);
    expect(parsePercent('0.5')).toBe(50);
    expect(parsePercent(' 100 ')).toBe(10_000);
  });

  it('refuses anything that isn’t a percentage from 0 to 100', () => {
    for (const text of ['', 'abc', '1.234', '-1', '100.01', '1,5']) {
      expect(parsePercent(text)).toBeNull();
    }
  });
});
