import { describe, expect, it } from '@jest/globals';
import type { FamilyBookingSummary } from '@mela/contracts';

import { groupFunctions } from './function-groups';

const TODAY = '2026-11-23';

function fn(id: string, date: string | null, status: FamilyBookingSummary['status'] = 'CONFIRMED') {
  return {
    id,
    venueName: 'Utsav',
    familyName: id,
    occasion: 'WEDDING',
    status,
    date,
    hallName: null,
    shiftName: null,
    startMinute: null,
    endMinute: null,
    access: { role: 'HOST', name: null, permissions: [] },
  } satisfies FamilyBookingSummary;
}

describe('a family’s functions, coming up and past', () => {
  it('puts the soonest first, today’s included, and a function with no day yet last', () => {
    const { upcoming } = groupFunctions(
      [
        fn('later', '2026-12-20'),
        fn('undated', null, 'HELD'),
        fn('today', TODAY),
        fn('soon', '2026-12-03'),
      ],
      TODAY,
    );

    expect(upcoming.map(({ id }) => id)).toEqual(['today', 'soon', 'later', 'undated']);
  });

  it('counts a day gone, or a function done or called off, as past, the latest first', () => {
    const { upcoming, past } = groupFunctions(
      [
        fn('cancelled', '2026-12-20', 'CANCELLED'),
        fn('long ago', '2025-05-01', 'COMPLETED'),
        fn('yesterday', '2026-11-22'),
      ],
      TODAY,
    );

    expect(upcoming).toEqual([]);
    expect(past.map(({ id }) => id)).toEqual(['cancelled', 'yesterday', 'long ago']);
  });
});
