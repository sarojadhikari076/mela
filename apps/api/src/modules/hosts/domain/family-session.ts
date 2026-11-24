import { createHmac } from 'node:crypto';

import { sameBytes } from '#core/crypto/same-bytes.js';

/** How long a proved number stays proved in its browser, before another code (decision 923). */
export const FAMILY_SESSION_DAYS = 7;

const DAY_MS = 86_400_000;
const SECOND_MS = 1_000;
/** A whole SHA-256: this proof opens a family's money, so it isn't cut short as a link's tag is. */
const TAG_LENGTH = 43;

/** A session made before decision 1059, which said when it ends and not when it was proved. */
function tagOf(ends: string, digits: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`family-session:${ends}:+${digits}`)
    .digest('base64url');
}

/** A session that says when its number was proved, under a purpose of its own. */
function provedTagOf(ends: string, digits: string, proved: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`family-session-proved:${ends}:+${digits}:${proved}`)
    .digest('base64url');
}

export type SignedFamilySession = { token: string; expiresAt: Date };

/**
 * The browser's proof that whoever holds it typed a code texted to this number (decision 923):
 * `<ends>.<digits>.<proved>.<tag>`, signed rather than stored, under a purpose no other link
 * shares. It says which number was proved, when, and until when the session lasts. The number
 * stays second, where the storefront and Mela read it. `provedAt` is when the code was typed: now
 * for a code typed now; for a session an account makes from a mobile it proved earlier, that
 * proof's date, or null when nobody can say (decision 1059), which the sagun ledger never takes as
 * fresh. Which bookings that number reaches, and as whom, is read afresh on every request, so the
 * proof never outlives a delegate's removal.
 */
export function signFamilySession(
  phone: string,
  now: Date,
  secret: string,
  provedAt: Date | null = now,
): SignedFamilySession {
  const expiresAt = new Date(now.getTime() + FAMILY_SESSION_DAYS * DAY_MS);
  const ends = String(Math.floor(expiresAt.getTime() / SECOND_MS));
  const digits = phone.slice(1);
  const proved = String(provedAt === null ? 0 : Math.floor(provedAt.getTime() / SECOND_MS));

  return {
    token: `${ends}.${digits}.${proved}.${provedTagOf(ends, digits, proved, secret)}`,
    expiresAt,
  };
}

/** The number a proof was made for, or null for one that is forged, edited or over. */
export function verifyFamilySession(token: string, secret: string, now: Date): string | null {
  return readFamilySession(token, secret, now)?.phone ?? null;
}

/** A proof that holds: its number, and when the code that made it was typed. */
export type ReadFamilySession = { phone: string; provedAt: Date };

const sameTag = (given: string, expected: string) => {
  const [left, right] = [Buffer.from(given), Buffer.from(expected)];

  return sameBytes(left, right);
};

const SECONDS = /^\d{1,12}$/;
const DIGITS = /^[1-9]\d{6,14}$/;

type SessionParts = { ends: string; digits: string; proved: string | null; tag: string };

/** A session's fields, if it has the shape of one: before decision 1059 or after it. */
function partsOf(token: string): SessionParts | null {
  const parts = token.split('.');

  if (parts.length !== 3 && parts.length !== 4) {
    return null;
  }

  const [ends = '', digits = ''] = parts;
  const proved = parts.length === 4 ? (parts[2] ?? '') : null;
  const tag = parts.at(-1) ?? '';
  const times = proved === null ? [ends] : [ends, proved];
  const isWellFormed =
    times.every((time) => SECONDS.test(time)) && DIGITS.test(digits) && tag.length === TAG_LENGTH;

  return isWellFormed ? { ends, digits, proved, tag } : null;
}

/**
 * The number a proof was made for and when its code was typed (decision 955: the sagun ledger asks
 * for a proof made in the last day). A session made before decision 1059 says only when it ends,
 * and was always made as its code was typed, seven days before. Null for a proof that is forged,
 * edited or over.
 */
export function readFamilySession(
  token: string,
  secret: string,
  now: Date,
): ReadFamilySession | null {
  const parts = partsOf(token);

  if (!parts) {
    return null;
  }

  const { ends, digits, proved, tag } = parts;
  const expected =
    proved === null ? tagOf(ends, digits, secret) : provedTagOf(ends, digits, proved, secret);
  const endsAt = Number(ends) * SECOND_MS;

  if (!sameTag(tag, expected) || endsAt <= now.getTime()) {
    return null;
  }

  const provedAt =
    proved === null
      ? new Date(endsAt - FAMILY_SESSION_DAYS * DAY_MS)
      : new Date(Number(proved) * SECOND_MS);

  return { phone: `+${digits}`, provedAt };
}
