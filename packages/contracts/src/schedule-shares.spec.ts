import { describe, expect, it } from 'vitest';

import { payersOf, shareBpOf, sharesMakeWhole } from './schedule-shares.js';

const instalment = (payer: string, amountMinor: number) => ({
  id: '00000000-0000-4000-8000-000000000001',
  stage: 'INSTALMENT' as const,
  sequence: 1,
  dueOn: '2026-12-01',
  payer,
  amountMinor,
  paidMinor: 0,
  dueMinor: amountMinor,
  overdue: false,
});

describe("a schedule's payers (decision 722)", () => {
  it('reads each share as a percentage, to the hundredth', () => {
    expect(shareBpOf('60')).toBe(6_000);
    expect(shareBpOf('33.33')).toBe(3_333);
    expect(sharesMakeWhole(['33.33', '33.33', '33.34'])).toBe(true);
    expect(sharesMakeWhole(['50', '40'])).toBe(false);
  });

  it("finds each payer's share from the instalments, the rounding on the first", () => {
    const money = {
      instalments: [
        instalment('Ram', 100_000),
        instalment('Sita', 100_000),
        instalment('Hari', 100_000),
      ],
    };

    expect(payersOf(money)).toEqual([
      { name: 'Ram', shareBp: 3_334 },
      { name: 'Sita', shareBp: 3_333 },
      { name: 'Hari', shareBp: 3_333 },
    ]);
    expect(payersOf({ instalments: [] })).toEqual([]);
  });
});
