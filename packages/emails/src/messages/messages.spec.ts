import { translationProblems } from '@mela/i18n';
import { describe, expect, it } from 'vitest';

import { en } from './en.js';
import { ne } from './ne.js';

/**
 * Decision 441. TypeScript already holds `ne.ts` to English's keys; this holds each Nepali message
 * to the same values and tags, so a dropped `{amount}` or `<link>` fails here rather than in a
 * buyer's inbox.
 */
describe('the buyer’s emails in Nepali', () => {
  it('have every English message, each taking the same values and tags', () => {
    expect(translationProblems(en, ne)).toEqual([]);
  });
});
