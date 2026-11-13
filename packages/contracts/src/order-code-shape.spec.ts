import { describe, expect, it } from 'vitest';

import { createComplaintSchema } from './complaints.js';

const orderCodeOf = createComplaintSchema.shape.orderCode;

// Decision 601: `ML-` from now on, and an order issued as `ME-` keeps its code.
describe('the shape of an order code a buyer types', () => {
  it.each(['ML-7K3M9Q', 'ME-7K3M9Q', ''])('takes %j', (code) => {
    expect(orderCodeOf.safeParse(code).success).toBe(true);
  });

  it.each(['TP-7K3M9Q', 'ML-7K3M9', 'ml-7k3m9q extra'])('refuses %j', (code) => {
    expect(orderCodeOf.safeParse(code).success).toBe(false);
  });
});
