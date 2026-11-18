import { describe, expect, it } from 'vitest';

import { isDemoMode } from './demo-mode';

describe('demo mode', () => {
  it('is off unless switched on in so many words', () => {
    expect(isDemoMode({})).toBe(false);
    expect(isDemoMode({ DEMO_MODE: 'true' })).toBe(false);
    expect(isDemoMode({ DEMO_MODE: 'on' })).toBe(true);
  });
});
