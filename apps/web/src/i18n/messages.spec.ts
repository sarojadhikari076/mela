import { describe, expect, it } from 'vitest';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

type Tree = { [key: string]: string | Tree };

/** Every message, by its dotted key. */
function flatten(tree: Tree, prefix = ''): Map<string, string> {
  return new Map(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[`${prefix}${key}`, value]]
        : [...flatten(value, `${prefix}${key}.`)],
    ),
  );
}

/**
 * The values a message takes, such as `{price}` or `{count, plural, …}`, and not the words inside
 * a plural's branches, such as `one {ticket}`, which a language is free to change.
 */
function argumentsOf(message: string): string[] {
  return [
    ...new Set(
      [...message.matchAll(/(?<!\b(?:zero|one|two|few|many|other|=\d+)\s*)\{(\w+)\s*[,}]/g)].map(
        ([, name]) => name ?? '',
      ),
    ),
  ].toSorted();
}

/** The rich-text tags a message wraps words in, such as `<terms>`, which become links. */
function tagsOf(message: string): string[] {
  return [...new Set([...message.matchAll(/<(\w+)>/g)].map(([, tag]) => tag ?? ''))].toSorted();
}

const english = flatten(en);
const nepali = flatten(ne);

/**
 * Decision 440. English is the source, so the build checks that every key the code uses is in
 * it; this holds Nepali to the same keys, and to the same values and tags in each, so a missing
 * translation or a dropped `{price}` fails here rather than on a buyer's page.
 */
describe('the Nepali messages', () => {
  it('have every English key, and no other', () => {
    expect([...nepali.keys()].toSorted()).toEqual([...english.keys()].toSorted());
  });

  it.each([...english])('%s takes the same values and tags in Nepali', (key, message) => {
    const translation = nepali.get(key) ?? '';

    expect(translation.trim()).not.toBe('');
    expect(argumentsOf(translation)).toEqual(argumentsOf(message));
    expect(tagsOf(translation)).toEqual(tagsOf(message));
  });
});
