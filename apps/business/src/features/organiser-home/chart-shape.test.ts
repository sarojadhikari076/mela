import { describe, expect, it } from '@jest/globals';

import { barHeights, sparkPath } from './chart-shape';

describe('the Home’s charts (M5)', () => {
  it('draws a sparkline from the lowest value on the floor to the highest at the top', () => {
    expect(sparkPath([0, 5, 10], 100, 20)).toBe('M0.0 20.0 L50.0 10.0 L100.0 0.0');
  });

  it('draws a steady series as a line across the middle, and nothing as nothing', () => {
    expect(sparkPath([3, 3], 100, 20)).toBe('M0.0 10.0 L100.0 10.0');
    expect(sparkPath([], 100, 20)).toBe('');
  });

  it('gives the busiest day the full height and a quiet one none', () => {
    expect(barHeights([0, 50, 100], 80)).toEqual([0, 40, 80]);
    expect(barHeights([0, 0], 80)).toEqual([0, 0]);
  });
});
