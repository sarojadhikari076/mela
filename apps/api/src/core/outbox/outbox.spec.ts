import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { keyedUuid } from './outbox.js';

describe('keyedUuid', () => {
  it('is the same UUID for one key, and another for another', () => {
    const first = keyedUuid('first-sale:019a0000-0000-7000-8000-000000000001');

    expect(keyedUuid('first-sale:019a0000-0000-7000-8000-000000000001')).toBe(first);
    expect(keyedUuid('first-sale:019a0000-0000-7000-8000-000000000002')).not.toBe(first);
  });

  it('is a valid version 8 UUID, which the outbox’s uuid column and zod both take', () => {
    const id = keyedUuid('sold-out:a:b');

    expect(z.uuid().safeParse(id).success).toBe(true);
    expect(id.charAt(14)).toBe('8');
  });
});
