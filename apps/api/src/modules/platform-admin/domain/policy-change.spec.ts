import { describe, expect, it } from 'vitest';

import { describeChange } from './policy-change.js';

describe('describeChange', () => {
  it('names each field that changed, before and after', () => {
    expect(
      describeChange(
        { trustLevel: 'NEW', payoutHoldDays: null },
        { trustLevel: 'TRUSTED', payoutHoldDays: 3 },
      ),
    ).toEqual({ trustLevel: 'NEW → TRUSTED', payoutHoldDays: 'none → 3' });
  });

  it('leaves out what was named but not changed, however its keys are ordered', () => {
    expect(
      describeChange(
        { limitOverrides: { eventsLive: 5, teamMembers: 3 } },
        { limitOverrides: { teamMembers: 3, eventsLive: 5 }, trustLevel: undefined },
      ),
    ).toEqual({});
  });

  it('shows an object as JSON', () => {
    expect(describeChange({ features: {} }, { features: { sms: false } })).toEqual({
      features: '{} → {"sms":false}',
    });
  });
});
