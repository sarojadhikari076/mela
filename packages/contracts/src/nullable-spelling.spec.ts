import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import * as contracts from './index.js';

/**
 * Zod collapses a nullable value with no other constraint and no metadata into
 * `type: ['string', 'null']`, which is JSON Schema 2020-12. nestjs-zod's OpenAPI 3.0 downgrade
 * only translates the `anyOf` spelling, so the array form reaches `@nestjs/swagger` untouched and
 * comes out as `type: 'array'`: a field that is a string or null is published, and generated, as
 * an array of strings.
 *
 * `nullableText` is the spelling that survives. This is what stops another one appearing.
 */
function collapsedNullables(schema: z.ZodType): string[] {
  const found: string[] = [];

  const walk = (node: unknown, path: string): void => {
    if (Array.isArray(node)) {
      node.forEach((item, index) => {
        walk(item, `${path}[${String(index)}]`);
      });
      return;
    }

    if (typeof node !== 'object' || node === null) {
      return;
    }

    for (const [key, value] of Object.entries(node)) {
      if (key === 'type' && Array.isArray(value)) {
        found.push(path);
      }

      walk(value, path ? `${path}.${key}` : key);
    }
  };

  walk(z.toJSONSchema(schema, { io: 'output', unrepresentable: 'any' }), '');

  return found;
}

const schemas = Object.entries(contracts).flatMap(([name, value]) =>
  value instanceof z.ZodType ? [[name, value] as const] : [],
);

describe('how a nullable value is spelled', () => {
  it('finds the schemas to check', () => {
    expect(schemas.length).toBeGreaterThan(50);
  });

  it('writes every nullable value as `anyOf`, never as a type array', () => {
    const collapsed = schemas.flatMap(([name, schema]) =>
      collapsedNullables(schema).map((path) => `${name}: ${path}`),
    );

    expect(collapsed).toEqual([]);
  });
});
