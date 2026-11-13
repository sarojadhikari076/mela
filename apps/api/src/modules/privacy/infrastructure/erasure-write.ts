import type { Pseudonym } from '../domain/erasure.js';

/** A term that appears in free text, and what replaces it. */
export type ScrubTerm = readonly [string, string];

/** What every erasing write is given: who the person becomes, and how they were spelled. */
export type ErasureWrite = {
  pseudonym: Pseudonym;
  terms: readonly ScrubTerm[];
  now: Date;
};
