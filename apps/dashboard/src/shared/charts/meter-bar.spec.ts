import { describe, expect, it } from 'vitest';

import { shareOf } from './meter-bar';

describe('shareOf', () => {
  it('is the share of the most, held between none and all', () => {
    expect(shareOf(25, 100)).toBe(0.25);
    expect(shareOf(120, 100)).toBe(1);
    expect(shareOf(-5, 100)).toBe(0);
  });

  it('is none when there is no most, rather than dividing by nought', () => {
    expect(shareOf(3, 0)).toBe(0);
    expect(shareOf(0, 0)).toBe(0);
  });
});
