import { describe, expect, it } from 'vitest';

import { describeChange } from './change.js';

describe('how far a figure moved', () => {
  it('says up or down, by how much, against the period before', () => {
    expect(describeChange(12, 10)).toEqual({ isUp: true, percent: '20%' });
    expect(describeChange(5, 10)).toEqual({ isUp: false, percent: '50%' });
    expect(describeChange(10, 10)).toEqual({ isUp: true, percent: '0%' });
  });

  it('says nothing with nothing before to compare with', () => {
    expect(describeChange(7, 0)).toBeNull();
  });
});
