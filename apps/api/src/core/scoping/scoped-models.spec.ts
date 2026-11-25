import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  OCCASION_LINKS,
  OCCASION_MODELS,
  VENUE_KEYED_OCCASION_MODELS,
} from '../occasion-scope/occasion-models.js';
import { PLATFORM_REACH, TENANT_MODELS } from '../tenancy/tenant-models.js';

import { PLATFORM_MODELS } from './platform-models.js';

const SCHEMA = join(import.meta.dirname, '../../../../../packages/db/prisma/schema');

/** Every model in the schema, with the fields it declares. */
function models(): Map<string, string> {
  return new Map(
    readdirSync(SCHEMA)
      .filter((file) => file.endsWith('.prisma'))
      .flatMap((file) =>
        [
          ...readFileSync(join(SCHEMA, file), 'utf8').matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm),
        ].map(([, name, body]): [string, string] => [name ?? '', body ?? '']),
      ),
  );
}

const has = (body: string, field: string) => new RegExp(`^\\s+${field}\\s`, 'm').test(body);
const sorted = (names: Iterable<string>) => [...names].toSorted((a, b) => a.localeCompare(b));

const occasionModels = Object.keys(OCCASION_MODELS);

describe('every model is a tenant’s, an occasion’s or the platform’s (ADR 0013)', () => {
  const schema = models();

  it('decides every model in the schema exactly once', () => {
    const decided = [
      ...TENANT_MODELS,
      ...Object.keys(PLATFORM_REACH),
      ...occasionModels,
      ...Object.keys(PLATFORM_MODELS),
    ];

    expect(sorted(decided)).toEqual(sorted(schema.keys()));
    expect(new Set(decided).size).toBe(decided.length);
  });

  it('puts every model that carries an organisation with the tenant client or a reason', () => {
    const withOrganisation = [...schema].filter(([, body]) => has(body, 'organizationId'));

    expect(sorted(withOrganisation.map(([name]) => name))).toEqual(
      sorted([
        ...TENANT_MODELS,
        ...Object.keys(PLATFORM_REACH),
        // The venue's keys, kept beside the occasion's until K1.8 (decision 1119).
        ...VENUE_KEYED_OCCASION_MODELS,
      ]),
    );
  });

  it('puts every model that carries an occasion with the occasion client, or names it a link', () => {
    for (const [name, body] of schema) {
      if (has(body, 'occasionId')) {
        expect([name, occasionModels.includes(name) || OCCASION_LINKS.has(name)]).toEqual([
          name,
          true,
        ]);
      }
    }
  });

  it('scopes each occasion model by a field it has, and only the root by its id', () => {
    for (const [name, field] of Object.entries(OCCASION_MODELS)) {
      expect([name, has(schema.get(name) ?? '', field)]).toEqual([name, true]);
    }

    expect(Object.entries(OCCASION_MODELS).filter(([, field]) => field === 'id')).toEqual([
      ['Occasion', 'id'],
    ]);
  });

  it('keeps the family’s own rows off the tenant client (decisions 1119 and 1120)', () => {
    for (const name of ['AbroadPage', 'Blessing', 'FunctionEvent', 'Gift', 'Household']) {
      expect([name, OCCASION_MODELS[name], TENANT_MODELS.has(name)]).toEqual([
        name,
        'occasionId',
        false,
      ]);
    }
  });

  it('gives every model reached past both clients a reason', () => {
    for (const reason of [...Object.values(PLATFORM_REACH), ...Object.values(PLATFORM_MODELS)]) {
      expect(reason.length).toBeGreaterThan(20);
    }
  });
});
