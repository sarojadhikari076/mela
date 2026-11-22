import { describe, expect, it } from 'vitest';

import { monotonePath, plot } from './curve';

describe('monotonePath', () => {
  it('draws nothing for no points, and a point for one', () => {
    expect(monotonePath([])).toBe('');
    expect(monotonePath([{ x: 1, y: 2 }])).toBe('M1 2');
  });

  it('draws a straight line through two points', () => {
    expect(
      monotonePath([
        { x: 0, y: 10 },
        { x: 30, y: 0 },
      ]),
    ).toBe('M0 10C10 6.67 20 3.33 30 0');
  });

  it('never carries the curve past a peak or below a trough', () => {
    const points = [
      { x: 0, y: 50 },
      { x: 10, y: 0 },
      { x: 20, y: 50 },
      { x: 30, y: 50 },
    ];
    const controls = [...monotonePath(points).matchAll(/-?\d+(?:\.\d+)?/g)].map(Number);
    const ys = controls.filter((_, index) => index % 2 === 1);

    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(50);
  });
});

describe('plot', () => {
  it('spreads a series across the box, the largest at the top and zero at the floor', () => {
    expect(plot([0, 5, 10], 104, 54, 2)).toEqual([
      { x: 2, y: 52 },
      { x: 52, y: 27 },
      { x: 102, y: 2 },
    ]);
  });

  it('lays a quiet series on the floor', () => {
    expect(plot([0, 0], 10, 10, 0)).toEqual([
      { x: 0, y: 10 },
      { x: 10, y: 10 },
    ]);
  });
});
