import { describe, expect, it } from 'vitest';

import {
  applyManifest,
  arrivals,
  judgeOffline,
  passOf,
  rememberAdmission,
  rememberPeople,
} from './door-state.js';
import { manifest, NOW, scanOf, ticket } from './test/door-fixtures.js';

/**
 * A household's pass (doc 22, P2c; decision 930): it admits up to N, the door asks "how many?",
 * and the counts are people, so a function's door shows "312 of 340" as the venue's screen does.
 */
describe('a household’s pass with no signal', () => {
  const withPass = () =>
    applyManifest(
      null,
      manifest({ tickets: [ticket('1'), ticket('p', { holderName: 'Household', admits: 5 })] }),
      NOW,
    );

  it('lets in as many as the door counted, up to what it admits, and queues the count', () => {
    const state = withPass();
    const three = judgeOffline(state, { ...scanOf('p'), people: 3 });

    expect(three.result).toMatchObject({
      outcome: 'ADMITTED',
      ticket: { admits: 5 },
      admission: { scanId: null, people: 3 },
    });
    expect(three.queued?.people).toBe(3);
    expect(judgeOffline(state, { ...scanOf('p'), people: 9 }).queued?.people).toBe(5);
    expect(judgeOffline(state, scanOf('1')).queued?.people).toBe(1);
  });

  it('is known as a pass before it is sent, with how many are already in on it', () => {
    const state = withPass();

    expect(passOf(state, '1')).toBeNull();
    expect(passOf(state, 'nope')).toBeNull();
    expect(passOf(state, 'p')).toMatchObject({ ticket: { id: 'p' }, inside: 0 });

    const { queued } = judgeOffline(state, { ...scanOf('p'), people: 2 });
    const after = rememberAdmission(state, queued ?? (scanOf('p') as never), true);

    expect(passOf(after, 'p')?.inside).toBe(2);
    expect(judgeOffline(after, { ...scanOf('p'), clientId: 'again' }).result).toMatchObject({
      outcome: 'ALREADY_ADMITTED',
      firstAdmission: { people: 2 },
    });
  });

  it('counts people in and the people the tickets admit', () => {
    const state = withPass();

    expect(arrivals(state)).toEqual({ admitted: 0, total: 6 });

    const { queued } = judgeOffline(state, { ...scanOf('p'), people: 3 });
    const inside = rememberAdmission(state, queued ?? (scanOf('p') as never), false, 's9');

    expect(arrivals(inside)).toEqual({ admitted: 3, total: 6 });
    expect(arrivals(rememberPeople(inside, 'p', 5))).toEqual({ admitted: 5, total: 6 });
  });

  it('takes the server’s count once the manifest has it, and its admission for late arrivals', () => {
    const state = applyManifest(
      withPass(),
      manifest({
        isFull: false,
        tickets: [],
        admissions: [
          {
            scanId: 's1',
            ticketId: 'p',
            at: NOW,
            byName: 'Sam',
            gateId: null,
            isLive: true,
            people: 4,
          },
        ],
      }),
      NOW,
    );

    expect(arrivals(state).admitted).toBe(4);
    expect(judgeOffline(state, scanOf('p')).result.firstAdmission).toMatchObject({
      scanId: 's1',
      people: 4,
    });
  });

  it('counts one for a list sealed before passes, which has no numbers', () => {
    const old = applyManifest(
      null,
      manifest({ tickets: [{ ...ticket('1'), admits: undefined as never }] }),
      NOW,
    );

    expect(arrivals(old)).toEqual({ admitted: 0, total: 1 });
    expect(passOf(old, '1')).toBeNull();
  });
});
