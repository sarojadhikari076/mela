import { createHmac } from 'node:crypto';

/** Reserved by RFC 2606, so a pseudonymised address can never receive mail by accident. */
const ERASED_DOMAIN = 'erased.invalid';

/** Enough that two erased buyers will not collide, short enough to read in a finance report. */
const PSEUDONYM_LENGTH = 12;

/** What an erased person's rows say instead of their name. */
export const ERASED_NAME = 'Erased';

export type Pseudonym = {
  /** Keyed to the contact, so one person's orders still group as one person. */
  email: string;
  firstName: string;
  lastName: string;
  name: string;
};

/**
 * Doc 09 asks for personal fields to be pseudonymised rather than deleted, because the money has
 * to stay explainable for years. This is the replacement: derived from the address or number they
 * proved with the signing secret, so it is stable for one person and reveals nothing without it.
 */
export function pseudonymFor(contact: string, secret: string): Pseudonym {
  const digest = createHmac('sha256', secret)
    .update(`erased:${contact.trim().toLowerCase()}`)
    .digest('hex')
    .slice(0, PSEUDONYM_LENGTH);

  return {
    email: `erased-${digest}@${ERASED_DOMAIN}`,
    firstName: ERASED_NAME,
    lastName: '',
    name: ERASED_NAME,
  };
}

function escapeForRegExp(term: string): string {
  return term.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

/**
 * A term only matches as a whole word, so a two-letter name does not eat the middle of "lift".
 * The boundary is added only at an end that is a word character: `\b` is ASCII-only, so asking
 * for one after "José" would never match at all.
 */
function patternFor(term: string): RegExp {
  const word = /[A-Za-z0-9_]/u;
  const start = word.test(term.slice(0, 1)) ? String.raw`\b` : '';
  const end = word.test(term.slice(-1)) ? String.raw`\b` : '';

  return new RegExp(`${start}${escapeForRegExp(term)}${end}`, 'giu');
}

/**
 * Takes a person out of text somebody wrote. Free text is where erasure gets hard: a lost-property
 * report says "it has Ada Byron's train ticket in it", and that is both the subject's personal
 * data and the organiser's record of a coat somebody is still looking for. Replacing only the
 * identifiers keeps the record useful and leaves nothing to identify anyone by.
 *
 * Each term is matched as text and without regard to case, since people type their own name and
 * address however they like.
 */
export function scrubText(text: string, terms: readonly (readonly [string, string])[]): string {
  return terms.reduce(
    (scrubbed, [term, replacement]) =>
      term === '' ? scrubbed : scrubbed.replaceAll(patternFor(term), replacement),
    text,
  );
}
