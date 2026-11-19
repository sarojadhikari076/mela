import { test } from 'node:test';
import assert from 'node:assert/strict';

import { copyProblems, messageFiles, wordsIn } from './copy-lint.mjs';

test('an argument counts as one word', () => {
  assert.equal(wordsIn('Sold {count} of {total}'), 4);
  assert.equal(wordsIn('  spaced   out  '), 2);
});

test('a hint keeps to 8 words and a description to 12', () => {
  const problems = copyProblems(
    {
      field: {
        nameHint: 'Shown on tickets, emails and event pages.',
        venueHint: 'Pick a venue Mela knows, or type a new one, made in the city above.',
        description: 'New events sell in this currency.',
        longDescription:
          'Accents your event pages, your emails and this dashboard, checked for readability always.',
      },
    },
    'messages.json',
  );

  assert.deepEqual(
    problems.map(({ key, rule }) => [key, rule]),
    [
      ['field.venueHint', 'hint over 8 words'],
      ['field.longDescription', 'description over 12 words'],
    ],
  );
});

test('a message over 120 characters fails, but a plural or select message may be longer', () => {
  const long = 'x '.repeat(70).trim();
  const problems = copyProblems(
    {
      body: long,
      count: `{count, plural, one {${long}} other {${long}}}`,
      kind: `{kind, select, door {${long}} other {${long}}}`,
    },
    'messages.json',
  );

  assert.deepEqual(
    problems.map(({ key }) => key),
    ['body'],
  );
});

test("legal and marketing prose is left out of the storefront's rules", () => {
  const long = 'x '.repeat(70).trim();
  const problems = copyProblems(
    { legal: { terms: long }, marketing: { hero: long }, checkout: { note: long } },
    'apps/web/messages/en.json',
  );

  assert.deepEqual(
    problems.map(({ key }) => key),
    ['checkout.note'],
  );
});

test('reads every app, and every dashboard area', () => {
  const files = messageFiles();

  assert.ok(files.includes('apps/web/messages/en.json'));
  assert.ok(files.includes('apps/door/messages/en.json'));
  assert.ok(files.some((file) => file.startsWith('apps/dashboard/messages/en/')));
});
