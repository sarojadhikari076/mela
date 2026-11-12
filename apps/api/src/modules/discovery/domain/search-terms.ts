/**
 * Letters, combining marks and digits. The marks matter: a Devanagari vowel sign is a mark, and
 * splitting on it would cut "काठमाडौं" into pieces no index holds.
 */
const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const MAX_TERMS = 8;

/**
 * A buyer's words as a `to_tsquery('simple', …)` input: every word must appear, and the last may
 * be half-typed, so "dhun nig" finds Dhun Nights while the search box is still being filled in
 * (decision 522). Only letters and digits survive, so nothing the buyer types can be read as
 * tsquery syntax. Null when there is nothing left to look for.
 */
export function prefixQuery(text: string): string | null {
  const words = (text.toLowerCase().match(WORD) ?? []).slice(0, MAX_TERMS);

  return words.length === 0 ? null : words.map((word) => `${word}:*`).join(' & ');
}
