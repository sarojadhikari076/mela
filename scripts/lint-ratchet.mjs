#!/usr/bin/env node
/**
 * The ratchet for doc 18's warning-level rules: `max-lines`, `max-lines-per-function`,
 * `complexity` and the relaxed `strict-boolean-expressions`. None of them measured zero, so none
 * can be an error, and a rule nothing enforces decays — which is the whole point of doc 18.
 *
 * **Why this exists rather than `--max-warnings 0` on the files you touched.** That was the first
 * design, and it conflates two different things: adding a warning, and editing a file that already
 * had some. Removing a single unused `export` keyword from `issues.service.ts` demanded that a
 * 382-line service be split and a complexity of 31 brought under 12 before the commit could land.
 * A rule that expensive on a one-word change is a rule people turn off with `--no-verify`, and
 * then it protects nothing.
 *
 * So the count is recorded per file in `.eslint-ratchet.json`, and the rule is simply: **a file's
 * count may fall, and may not rise.** Fixing a warning and forgetting to refresh the baseline is
 * caught too, because `--check` wants the numbers to match exactly — otherwise the slack would
 * quietly let a warning back in later.
 *
 *   pnpm lint:ratchet           refresh the baseline after fixing warnings
 *   pnpm lint:ratchet --check   fail if any file has more than its baseline (CI, `pnpm check`)
 *   node scripts/lint-ratchet.mjs --staged <files…>   the commit hook's narrower, faster form
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

const BASELINE = '.eslint-ratchet.json';
const ROOT = process.cwd();

/** Every workspace that can lint itself. A workspace with no flat config is skipped, not failed. */
function workspaces() {
  const listed = JSON.parse(
    execFileSync('pnpm', ['list', '--recursive', '--depth', '-1', '--json'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    }),
  );

  return listed
    .map(({ path }) => relative(ROOT, path))
    .filter((path) => path !== '' && existsSync(`${path}/eslint.config.js`))
    .sort();
}

/** `file → warning count`, for one workspace, from ESLint's own JSON. */
function countsIn(workspace, files = []) {
  const args = ['--dir', workspace, 'exec', 'eslint', '--format', 'json'];
  const targets = files.length > 0 ? files.map((file) => resolve(ROOT, file)) : ['.'];
  let output = '';

  try {
    output = execFileSync('pnpm', [...args, ...targets], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
  } catch (error) {
    // ESLint exits non-zero when it reports anything, including the warnings we are counting.
    output = error.stdout ?? '';

    if (output.trim() === '') {
      throw error;
    }
  }

  // `pnpm exec` can print its own banner above the JSON, so start at the array.
  const json = output.slice(output.indexOf('['));
  const counts = {};

  for (const file of JSON.parse(json)) {
    if (file.errorCount > 0) {
      const first = file.messages.find((message) => message.severity === 2);

      throw new Error(
        `${relative(ROOT, file.filePath)}:${first?.line ?? 0} ${first?.message ?? 'error'}\n` +
          'Fix the errors first: this only counts warnings.',
      );
    }

    if (file.warningCount > 0) {
      counts[relative(ROOT, file.filePath)] = file.warningCount;
    }
  }

  return counts;
}

function measureAll() {
  return workspaces().reduce((all, workspace) => ({ ...all, ...countsIn(workspace) }), {});
}

function readBaseline() {
  return existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')).files : {};
}

function write(counts) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);

  writeFileSync(
    BASELINE,
    `${JSON.stringify(
      {
        $comment: [
          'Doc 18 ratchet. Warnings per file for the four rules that could not start at zero.',
          'A count may fall and may not rise. Refresh with `pnpm lint:ratchet` after fixing some,',
          'and the diff is the evidence that they went down. See scripts/lint-ratchet.mjs.',
        ],
        total,
        files: Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))),
      },
      null,
      2,
    )}\n`,
  );

  return total;
}

const args = process.argv.slice(2);
const isCheck = args.includes('--check');
const stagedAt = args.indexOf('--staged');

if (stagedAt === -1 && !isCheck) {
  const total = write(measureAll());

  console.log(`Wrote ${BASELINE}: ${total} warnings.`);
  process.exit(0);
}

const baseline = readBaseline();
let counts;

if (stagedAt === -1) {
  counts = measureAll();
} else {
  const staged = args.slice(stagedAt + 1).map((file) => relative(ROOT, resolve(file)));
  const byWorkspace = new Map();

  for (const file of staged) {
    const workspace = /^(?:apps|packages)\/[^/]+/.exec(file)?.[0];

    if (workspace && existsSync(`${workspace}/eslint.config.js`)) {
      byWorkspace.set(workspace, [...(byWorkspace.get(workspace) ?? []), file]);
    }
  }

  counts = {};

  for (const [workspace, files] of byWorkspace) {
    Object.assign(counts, countsIn(workspace, files));
    // A staged file with no warnings left must not keep its old baseline entry.
    for (const file of files) {
      counts[file] ??= 0;
    }
  }
}

const risen = [];
const fallen = [];

for (const [file, count] of Object.entries(counts)) {
  const was = baseline[file] ?? 0;

  if (count > was) {
    risen.push(`  ${file}: ${was} → ${count}`);
  } else if (count < was) {
    fallen.push(`  ${file}: ${was} → ${count}`);
  }
}

// A whole-repository check also notices a file that lost every warning, or went away.
if (stagedAt === -1) {
  for (const [file, was] of Object.entries(baseline)) {
    if (!(file in counts)) {
      fallen.push(`  ${file}: ${was} → 0`);
    }
  }
}

if (risen.length > 0) {
  console.error(
    `These files gained warnings, which the ratchet does not allow:\n${risen.join('\n')}`,
  );
  console.error('\nFix them, or explain the rule in a scoped eslint-disable with a reason.');
  process.exit(1);
}

if (fallen.length > 0) {
  console.error(
    `Warnings went down — thank you. Run \`pnpm lint:ratchet\` to record it:\n${fallen.join('\n')}`,
  );
  process.exit(1);
}

console.log(`Ratchet holds: ${Object.keys(counts).length} file(s) checked.`);
