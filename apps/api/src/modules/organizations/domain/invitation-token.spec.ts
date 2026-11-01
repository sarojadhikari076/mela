import { describe, expect, it } from 'vitest';

import { invitationIdOf, signInvitation, verifyInvitation } from './invitation-token.js';

const ID = '01a192fa-0f9c-768d-bc55-fa5960054d91';
const SECRET = 'a-secret-that-is-long-enough-for-the-test';

describe('invitation tokens', () => {
  it('verifies a token it signed', () => {
    expect(verifyInvitation(signInvitation(ID, 'nonce', SECRET), 'nonce', SECRET)).toBe(true);
  });

  it('reads the invitation id back out', () => {
    expect(invitationIdOf(signInvitation(ID, 'nonce', SECRET))).toBe(ID);
  });

  it('stops working once the nonce changes, so resending kills the old link', () => {
    expect(verifyInvitation(signInvitation(ID, 'old', SECRET), 'new', SECRET)).toBe(false);
  });

  it('refuses a token from another secret', () => {
    expect(verifyInvitation(signInvitation(ID, 'nonce', 'another-secret'), 'nonce', SECRET)).toBe(
      false,
    );
  });

  it('refuses a signature moved onto another invitation', () => {
    const signature = signInvitation(ID, 'nonce', SECRET).split('.')[1] ?? '';
    const other = '01a192fa-0f9c-768d-bc55-fa5960054d92';

    expect(verifyInvitation(`${other}.${signature}`, 'nonce', SECRET)).toBe(false);
  });

  it.each(['', 'nonsense', `${ID}.`, `${ID}.short`, `not-a-uuid.abc`, `${ID}.a.b`])(
    'refuses the malformed token %j without throwing',
    (token) => {
      expect(verifyInvitation(token, 'nonce', SECRET)).toBe(false);
    },
  );

  it('has no id to read from a malformed token', () => {
    expect(invitationIdOf('nonsense')).toBeNull();
    expect(invitationIdOf('not-a-uuid.abc')).toBeNull();
  });
});
