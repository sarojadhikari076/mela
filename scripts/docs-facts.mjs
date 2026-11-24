#!/usr/bin/env node
/**
 * The README's figures, counted from the tree rather than typed (decision 1068). Hand-written
 * counts rotted: the README said 3 apps, 27 modules and 297 operations when the tree held 6, 32
 * and 353. `pnpm docs:facts` rewrites the block between the markers; `--check`, run by
 * `pnpm check`, fails when the block no longer matches the tree.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import * as prettier from 'prettier';

const ROOT = join(import.meta.dirname, '..');
const README = join(ROOT, 'README.md');
const START = '<!-- facts:start (pnpm docs:facts writes this block) -->';
const END = '<!-- facts:end -->';

const tracked = (...patterns) =>
  execFileSync('git', ['ls-files', '--', ...patterns], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);

const directories = (path) =>
  readdirSync(join(ROOT, path), { withFileTypes: true }).filter((entry) => entry.isDirectory());

function operations() {
  const document = JSON.parse(readFileSync(join(ROOT, 'packages/api-client/openapi.json'), 'utf8'));
  const methods = new Set(['get', 'post', 'put', 'patch', 'delete']);

  return Object.values(document.paths).reduce(
    (total, path) => total + Object.keys(path).filter((method) => methods.has(method)).length,
    0,
  );
}

function facts() {
  const apps = directories('apps').map(({ name }) => name);
  const nextApps = apps.filter((app) =>
    /"next"/.test(readFileSync(join(ROOT, 'apps', app, 'package.json'), 'utf8')),
  );
  const expoApps = apps.filter((app) =>
    /"expo"/.test(readFileSync(join(ROOT, 'apps', app, 'package.json'), 'utf8')),
  );
  const tables = tracked('packages/db/prisma/schema/*.prisma').flatMap(
    (file) => readFileSync(join(ROOT, file), 'utf8').match(/^model /gm) ?? [],
  ).length;
  const browser = tracked('apps/*/e2e/*.spec.ts').length;
  const integration = tracked('apps/api/test/*.test.ts').length;
  const unit = tracked('*.spec.ts', '*.spec.tsx', '*.test.ts', '*.test.tsx', '*.test.mjs').filter(
    (file) => !file.startsWith('apps/api/test/') && !/\/e2e\//.test(file),
  ).length;
  const adrs = readdirSync(join(ROOT, 'docs/adr')).filter((file) => /^\d{4}-/.test(file)).length;

  return {
    nextApps,
    expoApps,
    modules: directories('apps/api/src/modules').length,
    tables,
    unit,
    integration,
    browser,
    adrs,
  };
}

function block({ nextApps, expoApps, modules, tables, unit, integration, browser, adrs }) {
  const rows = [
    [
      '**Stack**',
      'TypeScript · NestJS 11 · Next.js 16 · Expo with HeroUI Native · PostgreSQL 18 + Prisma 7 · Redis + BullMQ · Stripe Connect, Khalti, eSewa · Better Auth',
    ],
    [
      '**Shape**',
      `${nextApps.length} Next.js apps, ${expoApps.length} Expo apps and 1 API (HTTP and worker) in a pnpm + Turborepo monorepo · ${modules} API modules · ${tables} tables · ${operations()} API operations`,
    ],
    [
      '**Tested by**',
      `${unit} unit and component spec files · ${integration} integration suites against real Postgres, PgBouncer and Redis · ${browser} browser specs`,
    ],
    [
      '**Decisions**',
      `[${adrs} ADRs](docs/adr) for the load-bearing ones, and [every decision](docs/14-decision-log.md) with the option rejected and why`,
    ],
    ['**Licence**', '[AGPL-3.0](LICENSE)'],
  ];

  return [
    START,
    '',
    '| | |',
    '| --- | --- |',
    ...rows.map(([name, value]) => `| ${name} | ${value} |`),
    '',
    END,
  ].join('\n');
}

const readme = readFileSync(README, 'utf8');
const from = readme.indexOf(START);
const to = readme.indexOf(END);

if (from === -1 || to === -1) {
  throw new Error(`README.md has no facts block: add ${START} and ${END}`);
}

// Formatted as the repository formats Markdown, so `--check` compares like with like.
const next = await prettier.format(
  readme.slice(0, from) + block(facts()) + readme.slice(to + END.length),
  { ...(await prettier.resolveConfig(README)), filepath: README },
);

if (process.argv.includes('--check')) {
  if (next !== readme) {
    console.error('README.md’s facts are out of date with the tree. Run `pnpm docs:facts`.');
    process.exit(1);
  }

  console.log('README.md’s facts match the tree.');
} else {
  writeFileSync(README, next);
  console.log('README.md’s facts written.');
}
