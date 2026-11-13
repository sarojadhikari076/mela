import { describe, expect, it } from 'vitest';

import { newOrderCode } from './order-code.js';

describe('order codes', () => {
  it('reads like ML-7K3M9Q, with nothing easily confused', () => {
    for (let round = 0; round < 500; round += 1) {
      expect(newOrderCode()).toMatch(/^ML-[A-HJKMNP-Z2-9]{6}$/);
    }
  });
});
