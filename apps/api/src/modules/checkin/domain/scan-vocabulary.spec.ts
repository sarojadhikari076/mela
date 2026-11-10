import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SCAN_OUTCOMES } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

const MIGRATIONS = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../../../packages/db/prisma/migrations',
);

/** The values the newest migration to define `constraint` allows. */
function allowedBy(constraint: string): string[] {
  const definition = readdirSync(MIGRATIONS)
    .filter((entry) => !entry.endsWith('.toml'))
    .sort()
    .map((entry) => readFileSync(join(MIGRATIONS, entry, 'migration.sql'), 'utf8'))
    .flatMap((sql) => [
      ...sql.matchAll(new RegExp(`"${constraint}" CHECK \\(([^;]+?)\\)[,;]`, 'g')),
    ])
    .at(-1)?.[1];

  return [...(definition ?? '').matchAll(/'([A-Z_]+)'/g)].flatMap(([, value]) => value ?? []);
}

/**
 * `scan.result` is text held by a CHECK, so the list lives in SQL as well as in the contract. A
 * new outcome without a migration would be refused at the gate, on the night, by the database.
 */
describe('the scan vocabulary', () => {
  it('is the same in the database as in the contract', () => {
    expect(allowedBy('scan_result_known').sort()).toEqual([...SCAN_OUTCOMES].sort());
  });

  it('allows the two ways a ticket is read', () => {
    expect(allowedBy('scan_method_known').sort()).toEqual(['MANUAL', 'QR']);
  });
});
