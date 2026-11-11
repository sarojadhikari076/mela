import { translationProblems } from '@mela/i18n';
import { describe, expect, it } from 'vitest';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

/**
 * Decision 440. English is the source; this holds Nepali to the same keys, and to the same values
 * and tags in each, so a dropped `{count}` fails here rather than at a gate.
 */
describe('the door app in Nepali', () => {
  it('has every English message, each taking the same values and tags', () => {
    expect(translationProblems(en, ne)).toEqual([]);
  });
});
