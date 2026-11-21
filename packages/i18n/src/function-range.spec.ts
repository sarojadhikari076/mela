import { describe, expect, it } from 'vitest';

import { functionDays, readFunctionRange } from './function-range.js';

describe('the days a functions list covers (decision 826)', () => {
  // Thursday 19 November 2026 is 3 Mangsir 2083.
  const today = '2026-11-19';

  it('is this week, Sunday to Saturday, unless another is asked for', () => {
    expect(readFunctionRange(undefined)).toBe('week');
    expect(readFunctionRange('year')).toBe('week');
    expect(functionDays('week', today)).toEqual({ from: '2026-11-15', to: '2026-11-21' });
  });

  it('is the week after, or the whole of Mangsir', () => {
    expect(functionDays('next', today)).toEqual({ from: '2026-11-22', to: '2026-11-28' });
    expect(functionDays('month', today)).toEqual({ from: '2026-11-17', to: '2026-12-15' });
  });
});
