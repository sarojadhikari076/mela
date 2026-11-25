import { describe, expect, it } from '@jest/globals';
import type { OccasionSummary } from '@mela/contracts';

import { plannedOccasions } from './reached-occasions';

const summary = (id: string, venueBooked = false): OccasionSummary => ({
  id,
  kind: 'PUJA',
  title: '',
  status: 'PLANNING',
  date: null,
  setting: 'HOME',
  place: null,
  guestEstimate: null,
  budgetMinor: null,
  currency: 'NPR',
  venueBooked,
  access: { memberId: `${id}-member`, role: 'HOST', name: '', permissions: [] },
});

describe('the functions an account plans (decisions 1114, 1127)', () => {
  it('leaves a palace’s function to its family page', () => {
    const planned = plannedOccasions([summary('puja'), summary('palace', true), summary('pasni')]);

    expect(planned.map(({ id }) => id)).toEqual(['puja', 'pasni']);
  });
});
