import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PROBLEM_CODES } from './problem-codes.js';

const APPS = join(import.meta.dirname, '../../../apps');

/** Each app's catalogue of words for the API's problems: the file and the namespace. */
const CATALOGUES = [
  ['web/messages/en.json', 'problems'],
  ['web/messages/ne.json', 'problems'],
  ['dashboard/messages/en/shared.json', 'problem'],
  ['dashboard/messages/ne/shared.json', 'problem'],
  ['business/messages/en.json', 'problem'],
  ['business/messages/ne.json', 'problem'],
  ['mobile/messages/en.json', 'problems'],
  ['mobile/messages/ne.json', 'problems'],
] as const;

/** A problem code is in capitals; the app's own words, such as `unreachable`, are not. */
const isCode = (key: string) => /^[A-Z][A-Z0-9_]+$/.test(key);

describe('the apps’ words for problems (decision 1067)', () => {
  it.each(CATALOGUES)('in %s name only codes the API sends', (file, namespace) => {
    const messages = JSON.parse(readFileSync(join(APPS, file), 'utf8')) as Record<string, unknown>;
    const words = Object.keys(messages[namespace] ?? {});
    const known = new Set<string>(PROBLEM_CODES);

    expect(words.filter((key) => isCode(key) && !known.has(key))).toEqual([]);
  });
});
