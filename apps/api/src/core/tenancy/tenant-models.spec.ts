import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PLATFORM_REACH, TENANT_MODELS } from './tenant-models.js';

const SCHEMA = join(import.meta.dirname, '../../../../../packages/db/prisma/schema');

/** Every model with an `organizationId` field, read from the schema itself. */
function organisationModels(): string[] {
  return readdirSync(SCHEMA)
    .filter((file) => file.endsWith('.prisma'))
    .flatMap((file) =>
      [...readFileSync(join(SCHEMA, file), 'utf8').matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm)]
        .filter(([, , body]) => /^\s+organizationId\s/m.test(body ?? ''))
        .map(([, name]) => name ?? ''),
    )
    .toSorted((a, b) => a.localeCompare(b));
}

describe('the tenant models (decision 1066)', () => {
  it('put every model that carries an organisation in exactly one of the two sets', () => {
    const decided = [...TENANT_MODELS, ...Object.keys(PLATFORM_REACH)].toSorted((a, b) =>
      a.localeCompare(b),
    );

    expect(decided).toEqual(organisationModels());
  });

  it('give every model reached past the tenant client a reason', () => {
    for (const reason of Object.values(PLATFORM_REACH)) {
      expect(reason.length).toBeGreaterThan(20);
    }
  });
});
