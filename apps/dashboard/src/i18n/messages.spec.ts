import { translationProblems } from '@mela/i18n';
import { describe, expect, it } from 'vitest';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

/**
 * Decision 442. English is the source, so the build checks that every key the code uses is in
 * it; this holds Nepali to the same keys, values and tags, so a dropped `{count}` fails here
 * rather than on an organiser's screen.
 */
describe('the dashboard in Nepali', () => {
  it('has every English message, each taking the same values and tags', () => {
    expect(translationProblems(en, ne)).toEqual([]);
  });
});
