import { describe, expect, it } from 'vitest';

import { readTakingsRange, takingsDays } from './takings-range.js';

describe('the days a takings range covers (decision 825)', () => {
  // Thursday 19 November 2026 is 3 Mangsir 2083.
  const today = '2026-11-19';

  it('is today alone by default, and for anything it can’t read', () => {
    expect(readTakingsRange(undefined)).toBe('today');
    expect(readTakingsRange('year')).toBe('today');
    expect(takingsDays('today', today)).toEqual({ from: today, to: today });
  });

  it('runs the week from its Sunday, and the month from the first of Mangsir', () => {
    expect(takingsDays('week', today)).toEqual({ from: '2026-11-15', to: today });
    expect(takingsDays('month', today)).toEqual({ from: '2026-11-17', to: today });
  });
});
