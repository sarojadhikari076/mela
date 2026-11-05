import { createHmac, timingSafeEqual } from 'node:crypto';

import { isUuid } from '@ticketpulse/contracts';

function signature(id: string, nonce: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(`invitation:${id}:${nonce}`).digest();
}

/**
 * Worked out from a stored nonce and a secret that isn't in the database, so a leaked backup can't
 * produce a working link, and no job or outbox row ever has to carry one.
 */
export function signInvitation(id: string, nonce: string, secret: string): string {
  return `${id}.${signature(id, nonce, secret).toString('base64url')}`;
}

export function invitationIdOf(token: string): string | null {
  const [id] = token.split('.');

  return isUuid(id) ? (id ?? null) : null;
}

export function verifyInvitation(token: string, nonce: string, secret: string): boolean {
  const [id, given, ...rest] = token.split('.');

  if (!id || !given || rest.length > 0 || invitationIdOf(token) === null) {
    return false;
  }

  const expected = signature(id, nonce, secret);
  const actual = Buffer.from(given, 'base64url');

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
