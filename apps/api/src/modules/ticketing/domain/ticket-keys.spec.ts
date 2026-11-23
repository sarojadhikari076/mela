import { describe, expect, it } from 'vitest';

import { ticketKeySet } from './ticket-keys.js';

const OLD = 'the-secret-every-ticket-so-far-was-signed-under';
const NEW = 'a-second-secret-that-signs-the-tickets-from-now';

describe('the ticket signing keys (decision 1060)', () => {
  it('are the one secret as k1 when no list is given, so nothing changes', () => {
    const keys = ticketKeySet({ list: undefined, currentId: 'k1', fallback: OLD });

    expect(keys.currentId).toBe('k1');
    expect([...keys.secrets]).toEqual([['k1', OLD]]);
  });

  it('sign new tickets with the current key and keep the others for those already out', () => {
    const keys = ticketKeySet({ list: `k2=${NEW},k1=${OLD}`, currentId: 'k2', fallback: OLD });

    expect(keys.currentId).toBe('k2');
    expect(keys.secrets.get('k1')).toBe(OLD);
    expect(keys.secrets.get('k2')).toBe(NEW);
  });

  it.each([
    ['an id that is not one', `key2=${NEW}`],
    ['a secret too short to sign with', 'k2=short'],
    ['an entry with no secret', 'k2'],
    ['the same id twice', `k2=${NEW},k2=${OLD}`],
  ])('stop the API at boot for %s', (_, list) => {
    expect(() => ticketKeySet({ list, currentId: 'k2', fallback: OLD })).toThrow(
      /TICKET_SIGNING_KEYS/,
    );
  });

  it('stop the API at boot when the current key is not on the list', () => {
    expect(() => ticketKeySet({ list: `k1=${OLD}`, currentId: 'k2', fallback: OLD })).toThrow(
      /TICKET_SIGNING_KEY_ID/,
    );
  });

  it('never put a secret in what they say when they stop', () => {
    expect(() => ticketKeySet({ list: `k2=${NEW},bad`, currentId: 'k2', fallback: OLD })).toThrow(
      /^(?!.*a-second-secret).*$/,
    );
  });
});
