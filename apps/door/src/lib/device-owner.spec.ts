import { describe, expect, it } from 'vitest';

import { belongsToSomeoneElse, resume } from './device-owner';

describe('starting up', () => {
  it('ends a session first when this phone signed out without the server hearing', () => {
    expect(resume({ isSignOutPending: true, ownerId: null, serverUserId: 'ada' })).toBe(
      'end-session-first',
    );
  });

  it('lets the owner carry on, and nobody else', () => {
    expect(resume({ isSignOutPending: false, ownerId: 'ada', serverUserId: 'ada' })).toBe('accept');
    expect(resume({ isSignOutPending: false, ownerId: 'ada', serverUserId: 'bea' })).toBe(
      'signed-out',
    );
  });

  it('lets the person whose cookie it is in when the phone holds nobody’s data', () => {
    expect(resume({ isSignOutPending: false, ownerId: null, serverUserId: 'ada' })).toBe('accept');
  });

  it('signs nobody in when the server knows nobody', () => {
    expect(resume({ isSignOutPending: false, ownerId: 'ada', serverUserId: null })).toBe(
      'signed-out',
    );
  });
});

describe('signing in', () => {
  it('clears what someone else left, and keeps what the same person left', () => {
    expect(belongsToSomeoneElse('ada', 'bea')).toBe(true);
    expect(belongsToSomeoneElse('ada', 'ada')).toBe(false);
    expect(belongsToSomeoneElse(null, 'bea')).toBe(false);
  });
});
