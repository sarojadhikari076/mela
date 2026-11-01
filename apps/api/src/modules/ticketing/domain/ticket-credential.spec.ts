import { describe, expect, it } from 'vitest';

import { publicKeyFor, signTicket, verifyTicket } from './ticket-credential.js';

const SECRET = 'a-secret-that-is-long-enough-for-tests';
const EVENT = '01970000-0000-7000-8000-000000000001';
const OTHER_EVENT = '01970000-0000-7000-8000-000000000002';
const TICKET = '01970000-0000-7000-8000-000000000003';
const ticket = { eventId: EVENT, ticketId: TICKET, keyId: 'k1' };

describe('ticket credentials', () => {
  it('reads tp1.<ticket>.<key>.<signature>, and checks with only the public key', () => {
    const credential = signTicket(SECRET, ticket);

    expect(credential).toMatch(new RegExp(`^tp1\\.${TICKET}\\.k1\\.[\\w-]{86}$`));
    expect(verifyTicket(credential, publicKeyFor(SECRET, EVENT, 'k1'))).toBe(TICKET);
  });

  it('gives the same credential each time, so a ticket never changes', () => {
    expect(signTicket(SECRET, ticket)).toBe(signTicket(SECRET, ticket));
  });

  it('refuses a changed ticket id', () => {
    const forged = signTicket(SECRET, ticket).replace(TICKET, OTHER_EVENT);

    expect(verifyTicket(forged, publicKeyFor(SECRET, EVENT, 'k1'))).toBeNull();
  });

  it.each([
    ['another event', OTHER_EVENT, 'k1', SECRET],
    ['a rotated key', EVENT, 'k2', SECRET],
    ['another secret', EVENT, 'k1', 'a-different-secret-that-is-long-enough'],
  ])('refuses a key from %s', (_name, eventId, keyId, secret) => {
    expect(
      verifyTicket(signTicket(SECRET, ticket), publicKeyFor(secret, eventId, keyId)),
    ).toBeNull();
  });

  it.each(['', 'nonsense', 'tp1.a.b', 'tp2.a.b.c', 'tp1.a.b.c.d'])('refuses %j', (credential) => {
    expect(verifyTicket(credential, publicKeyFor(SECRET, EVENT, 'k1'))).toBeNull();
  });
});
