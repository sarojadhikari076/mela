#!/usr/bin/env node
/**
 * The copy rules of doc 04 (decision 813), enforced on every app's English messages:
 *
 * - a hint (`…hint`) is 8 words or fewer: if it can't be said in 8, it goes behind an ⓘ;
 * - a description (`…description`) is 12 words or fewer: a page or section says what it is for;
 * - no message is over 120 characters, except plural and select messages, which hold several.
 *
 * Legal text and the marketing pages are prose people read on purpose, so they are left out. The
 * Nepali files mirror the English keys (the i18n parity test) and are read by a person.
 *
 *   pnpm lint:copy            fail on any message over its limit
 *   pnpm lint:copy --report   list them and pass
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMITS = { hintWords: 8, descriptionWords: 12, characters: 120 };

/** Where prose is the point: whole subtrees of one file, by key prefix. */
export const PROSE = { 'apps/web/messages/en.json': ['marketing.', 'legal.'] };

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Words as a reader counts them: an argument such as `{name}` is one word. */
export function wordsIn(text) {
  return text
    .replace(/\{[^{}]*\}/g, 'X')
    .split(/\s+/)
    .filter(Boolean).length;
}

function* entries(value, path = []) {
  if (typeof value === 'string') {
    yield [path.join('.'), value];
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      yield* entries(child, [...path, key]);
    }
  }
}

/** Every message in one file that breaks a rule, as `{ file, key, rule, text }`. */
export function copyProblems(messages, file, prose = PROSE[file] ?? []) {
  const problems = [];

  for (const [key, text] of entries(messages)) {
    if (prose.some((prefix) => key.startsWith(prefix))) {
      continue;
    }

    const name = key.split('.').at(-1) ?? '';
    const words = wordsIn(text);
    const isChoice = /,\s*(plural|select|selectordinal)\s*,/.test(text);

    if (/hint$/i.test(name) && words > LIMITS.hintWords) {
      problems.push({ file, key, rule: `hint over ${LIMITS.hintWords} words`, text });
    } else if (/description$/i.test(name) && words > LIMITS.descriptionWords) {
      problems.push({ file, key, rule: `description over ${LIMITS.descriptionWords} words`, text });
    } else if (!isChoice && text.length > LIMITS.characters) {
      problems.push({ file, key, rule: `over ${LIMITS.characters} characters`, text });
    }
  }

  return problems;
}

/** The English message files of every app. */
export function messageFiles(root = ROOT) {
  const dashboard = join('apps', 'dashboard', 'messages', 'en');

  return [
    join('apps', 'web', 'messages', 'en.json'),
    join('apps', 'door', 'messages', 'en.json'),
    ...readdirSync(join(root, dashboard))
      .filter((name) => name.endsWith('.json'))
      .sort()
      .map((name) => join(dashboard, name)),
  ];
}

function main() {
  const report = process.argv.includes('--report');
  const problems = messageFiles().flatMap((file) =>
    copyProblems(JSON.parse(readFileSync(join(ROOT, file), 'utf8')), file),
  );

  for (const { file, key, rule, text } of problems) {
    console.log(`${file}  ${key}  (${rule})\n  ${text}`);
  }

  console.log(
    problems.length === 0
      ? 'Every message keeps to doc 04’s copy rules.'
      : `${String(problems.length)} messages are over their limit (doc 04, "Copy").`,
  );

  if (problems.length > 0 && !report) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}
