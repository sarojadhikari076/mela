// Writes what @mela/i18n formats on Node to golden.json, which a phone compares on Hermes
// (doc 23's Testing, decision 994). Run after a change to formatting: `pnpm --filter @mela/i18n golden`.
import { writeFileSync } from 'node:fs';
import { stdout } from 'node:process';
import { URL } from 'node:url';

import { goldenCases } from '../dist/index.js';

const cases = goldenCases();
const sorted = Object.fromEntries(
  Object.entries(cases).sort(([one], [other]) => one.localeCompare(other)),
);

writeFileSync(new URL('../golden.json', import.meta.url), `${JSON.stringify(sorted, null, 2)}\n`);
stdout.write(`golden.json: ${String(Object.keys(sorted).length)} cases\n`);
