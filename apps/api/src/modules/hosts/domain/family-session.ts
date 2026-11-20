import { createHmac, timingSafeEqual } from 'node:crypto';

/** How long a proved number stays proved in its browser, before another code (decision 923). */
export const FAMILY_SESSION_DAYS = 7;

const DAY_MS = 86_400_000;
const SECOND_MS = 1_000;
/** A whole SHA-256: this proof opens a family's money, so it isn't cut short as a link's tag is. */
const TAG_LENGTH = 43;

function tagOf(ends: string, digits: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`family-session:${ends}:+${digits}`)
    .digest('base64url');
}

export type SignedFamilySession = { token: string; expiresAt: Date };

/**
 * The browser's proof that whoever holds it typed a code texted to this number (decision 923):
 * `<ends>.<digits>.<tag>`, signed rather than stored, under a purpose no other link shares. It
 * says only which number was proved and until when. Which bookings that number reaches, and as
 * whom, is read afresh on every request, so the proof never outlives a delegate's removal.
 */
export function signFamilySession(phone: string, now: Date, secret: string): SignedFamilySession {
  const expiresAt = new Date(now.getTime() + FAMILY_SESSION_DAYS * DAY_MS);
  const ends = String(Math.floor(expiresAt.getTime() / SECOND_MS));
  const digits = phone.slice(1);

  return { token: `${ends}.${digits}.${tagOf(ends, digits, secret)}`, expiresAt };
}

/** The number a proof was made for, or null for one that is forged, edited or over. */
export function verifyFamilySession(token: string, secret: string, now: Date): string | null {
  return readFamilySession(token, secret, now)?.phone ?? null;
}

/** A proof that holds: its number, and when the code that made it was typed. */
export type ReadFamilySession = { phone: string; provedAt: Date };

/**
 * The number a proof was made for and when it was made, which its end says, seven days before
 * (decision 955: the sagun ledger asks for a proof made in the last day). Null for a proof that is
 * forged, edited or over.
 */
export function readFamilySession(
  token: string,
  secret: string,
  now: Date,
): ReadFamilySession | null {
  const parts = token.split('.');

  if (parts.length !== 3) {
    return null;
  }

  const [ends = '', digits = '', tag = ''] = parts;

  if (!/^\d{1,12}$/.test(ends) || !/^[1-9]\d{6,14}$/.test(digits) || tag.length !== TAG_LENGTH) {
    return null;
  }

  const expected = Buffer.from(tagOf(ends, digits, secret));
  const given = Buffer.from(tag);

  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }

  const endsAt = Number(ends) * SECOND_MS;

  return endsAt > now.getTime()
    ? { phone: `+${digits}`, provedAt: new Date(endsAt - FAMILY_SESSION_DAYS * DAY_MS) }
    : null;
}
