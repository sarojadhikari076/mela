import { describe, expect, it } from 'vitest';

import { en } from './en.js';
import { ne } from './ne.js';

type Tree = { readonly [key: string]: string | Tree };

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
 * The values a message takes, such as `{amount}` or `{count, plural, …}`, and not the words
 * inside a plural's or a select's branches, which a language is free to change.
 */
function argumentsOf(message: string): string[] {
  return [
    ...new Set(
      [
        ...message.matchAll(
          /(?<!\b(?:zero|one|two|few|many|other|today|tomorrow|=\d+)\s*)\{(\w+)\s*[,}]/g,
        ),
      ].map(([, name]) => name ?? ''),
    ),
  ].toSorted();
}

/** The rich-text tags a message wraps words in, such as `<link>`. */
function tagsOf(message: string): string[] {
  return [...new Set([...message.matchAll(/<(\w+)>/g)].map(([, tag]) => tag ?? ''))].toSorted();
}

const english = flatten(en);
const nepali = flatten(ne);

/**
 * Decision 440. TypeScript already holds `ne.ts` to English's keys; this holds each Nepali message
 * to the same values and tags, so a dropped `{amount}` or `<link>` fails here rather than in a
 * buyer's inbox.
 */
describe('the Nepali email messages', () => {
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
