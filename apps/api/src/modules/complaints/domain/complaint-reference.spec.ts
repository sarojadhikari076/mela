import { describe, expect, it } from 'vitest';

import { newComplaintReference } from './complaint-reference.js';

describe('newComplaintReference', () => {
  it('is CMP- and six letters and digits nobody can misread', () => {
    for (let index = 0; index < 50; index += 1) {
      expect(newComplaintReference()).toMatch(/^CMP-[A-HJKMNP-Z2-9]{6}$/);
    }
  });
});
