import { describe, expect, it } from '@jest/globals';
import { translationProblems } from '@mela/i18n';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

/**
 * Decision 440, as for the other apps: English is the source, and Nepali has every message with
 * the same values and tags, so a dropped `{email}` fails here rather than on a buyer's phone.
 */
describe('Mela in Nepali', () => {
  it('has every English message, each taking the same values and tags', () => {
    expect(translationProblems(en, ne)).toEqual([]);
  });
});
