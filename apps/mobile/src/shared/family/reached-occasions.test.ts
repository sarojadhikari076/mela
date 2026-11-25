import { describe, expect, it } from '@jest/globals';
import type { OccasionSummary } from '@mela/contracts';

import type { FamilyProof } from './kept-proofs';
import { reachedOccasions } from './reached-occasions';

const proof = (phone: string): FamilyProof => ({
  phone,
  token: `proof-${phone}`,
  expiresAt: '2026-12-01T00:00:00Z',
});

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

describe('the functions a phone’s numbers plan (decision 1114)', () => {
  it('takes each once, by the first number reaching it, and leaves a palace’s to its family page', () => {
    const host = proof('+9779861000001');
    const cohost = proof('+9779861000002');
    const reached = reachedOccasions(
      [host, cohost],
      [
        [summary('puja'), summary('palace', true)],
        [summary('puja'), summary('pasni')],
      ],
    );

    expect(reached.map(({ id, proof: { phone } }) => [id, phone])).toEqual([
      ['puja', host.phone],
      ['pasni', cohost.phone],
    ]);
  });

  it('waits for a number still being read', () => {
    expect(reachedOccasions([proof('+9779861000003')], [undefined])).toEqual([]);
  });
});
