import { translationProblems } from '@mela/i18n';
import { describe, expect, it } from 'vitest';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

/**
 * Decision 440. English is the source, so the build checks that every key the code uses is in
 * it; this holds Nepali to the same keys, and to the same values and tags in each, so a missing
 * translation or a dropped `{price}` fails here rather than on a buyer's page.
 */
describe('the storefront in Nepali', () => {
  it('has every English message, each taking the same values and tags', () => {
    expect(translationProblems(en, ne)).toEqual([]);
  });
});
