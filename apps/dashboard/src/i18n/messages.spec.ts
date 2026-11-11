import { translationProblems } from '@mela/i18n';
import { describe, expect, it } from 'vitest';

import { MESSAGE_FILES } from './messages';

const AREAS = Object.keys(MESSAGE_FILES.en) as (keyof typeof MESSAGE_FILES.en)[];

/**
 * Decision 442. English is the source, so the build checks that every key the code uses is in
 * it; this holds Nepali to the same keys, values and tags, so a dropped `{count}` fails here
 * rather than on an organiser's screen.
 */
describe('the dashboard in Nepali', () => {
  it.each(AREAS)(
    'has every English message in %s, each taking the same values and tags',
    (area) => {
      expect(translationProblems(MESSAGE_FILES.en[area], MESSAGE_FILES.ne[area])).toEqual([]);
    },
  );

  it('keeps each namespace in one file, so no area overwrites another', () => {
    const namespaces = AREAS.flatMap((area) => Object.keys(MESSAGE_FILES.en[area]));

    expect(namespaces.filter((name, index) => namespaces.indexOf(name) !== index)).toEqual([]);
  });
});
