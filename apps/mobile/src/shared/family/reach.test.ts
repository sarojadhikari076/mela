import { describe, expect, it } from '@jest/globals';
import type { FamilyBookingSummary } from '@mela/contracts';

import type { FamilyProof } from './kept-proofs';
import { liveProofs, reachedFunctions } from './reach';

const NOW = Date.parse('2026-11-23T12:00:00.000Z');
const LATER = '2026-11-30T12:00:00.000Z';
const ENDED = '2026-11-22T12:00:00.000Z';

const proof = (phone: string, expiresAt = LATER, token = `t.${phone}`): FamilyProof => ({
  phone,
  token,
  expiresAt,
});

function fn(id: string, role: 'HOST' | 'DELEGATE' = 'HOST'): FamilyBookingSummary {
  return {
    id,
    venueName: 'Utsav',
    familyName: 'Shrestha family',
    occasion: 'WEDDING',
    status: 'CONFIRMED',
    date: '2026-11-30',
    hallName: null,
    shiftName: null,
    startMinute: null,
    endMinute: null,
    access: { role, name: null, permissions: [] },
  };
}

describe('the numbers a phone opens family pages with (decision 923)', () => {
  it('takes the account’s proof over one kept on the phone for the same number', () => {
    const account = proof('+9779841000001', LATER, 'from-account');
    const kept = proof('+9779841000001', LATER, 'from-code');

    expect(liveProofs([account], [kept], NOW)).toEqual([account]);
  });

  it('keeps a number proved only on this phone, after the account’s', () => {
    const account = proof('+9779841000001');
    const kept = proof('+9779851000014');

    expect(liveProofs([account], [kept], NOW)).toEqual([account, kept]);
  });

  it('leaves out a proof that has ended, wherever it came from', () => {
    expect(
      liveProofs([proof('+9779841000001', ENDED)], [proof('+9779851000014', ENDED)], NOW),
    ).toEqual([]);
  });
});

describe('what the numbers reach', () => {
  it('lists each function once, opened by the first number that reaches it', () => {
    const host = proof('+9779841000001');
    const delegate = proof('+9779851000011');
    const reached = reachedFunctions(
      [host, delegate],
      [[fn('wedding')], [fn('wedding', 'DELEGATE'), fn('pasni', 'DELEGATE')]],
    );

    expect(reached.map(({ id, proof: { phone } }) => [id, phone])).toEqual([
      ['wedding', host.phone],
      ['pasni', delegate.phone],
    ]);
    expect(reached[0]?.access.role).toBe('HOST');
  });

  it('reaches nothing through a number whose list hasn’t been read', () => {
    expect(reachedFunctions([proof('+9779841000001')], [undefined])).toEqual([]);
  });
});
