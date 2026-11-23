import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';

import type { Env } from '#core/config/env.js';
import { EnvService } from '#core/config/env.service.js';

import { verifyTicket } from '../domain/ticket-credential.js';

import { TicketKeys } from './ticket-keys.js';

const OLD = 'the-secret-every-ticket-so-far-was-signed-under';
const NEW = 'a-second-secret-that-signs-the-tickets-from-now';
const EVENT = '0193f0d2-0000-7000-8000-000000000001';
const TICKET = '0193f0d2-0000-7000-8000-0000000000aa';

const keysWith = (values: Partial<Env>) =>
  new TicketKeys(
    new EnvService(
      new ConfigService<Env, true>({
        TICKET_SIGNING_SECRET: OLD,
        TICKET_SIGNING_KEY_ID: 'k1',
        ...values,
      }),
    ),
  );

describe('rotating the ticket keys (decision 1060)', () => {
  it('signs new tickets with the new key while the old one still verifies those already out', () => {
    const before = keysWith({});
    const after = keysWith({
      TICKET_SIGNING_KEYS: `k2=${NEW},k1=${OLD}`,
      TICKET_SIGNING_KEY_ID: 'k2',
    });
    const issuedBefore = before.credential({ eventId: EVENT, ticketId: TICKET, keyId: 'k1' });
    const issuedAfter = after.credential({
      eventId: EVENT,
      ticketId: TICKET,
      keyId: after.currentKeyId,
    });

    expect(after.currentKeyId).toBe('k2');
    expect(verifyTicket(issuedBefore, after.publicKey(EVENT, 'k1') ?? '')).toBe(TICKET);
    expect(verifyTicket(issuedAfter, after.publicKey(EVENT, 'k2') ?? '')).toBe(TICKET);
    expect(verifyTicket(issuedAfter, after.publicKey(EVENT, 'k1') ?? '')).toBeNull();
  });

  it('verifies nothing under a retired key, and refuses to sign with one', () => {
    const retired = keysWith({ TICKET_SIGNING_KEYS: `k2=${NEW}`, TICKET_SIGNING_KEY_ID: 'k2' });

    expect(retired.publicKey(EVENT, 'k1')).toBeNull();
    expect(() => retired.credential({ eventId: EVENT, ticketId: TICKET, keyId: 'k1' })).toThrow(
      /retired/,
    );
  });
});
