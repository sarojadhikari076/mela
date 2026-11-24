import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { createHttpApp } from './support/create-http-app.js';

/**
 * What the schema itself must keep true as migrations are added (decision 1065), read from the
 * catalogue of the database the whole migration chain built, so a new table can't forget them.
 */
let app: INestApplication<App>;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
});

afterAll(async () => {
  await app.close();
});

describe('the schema', () => {
  /*
   * Postgres indexes the referenced side of a foreign key and never the referencing one, so a
   * delete of a parent, or a read of a parent's children, scans the child table under lock. A key
   * counts as served by an index that starts with its own first column, or with another of its
   * columns and then that one, as a tenant index `(organization_id, event_id)` serves
   * `(event_id, organization_id)`.
   */
  it('gives every foreign key an index that leads with its own column', async () => {
    const unserved = await prisma.$queryRaw<{ key: string }[]>`
      SELECT c.conrelid::regclass || '(' ||
        (SELECT string_agg(a.attname, ', ' ORDER BY k.ord)
           FROM unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord)
           JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) || ')' AS key
      FROM pg_constraint c
      WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
        AND NOT EXISTS (
          SELECT 1 FROM pg_index i
          WHERE i.indrelid = c.conrelid
            AND (i.indkey[0] = c.conkey[1]
              OR (i.indkey[0] = ANY (c.conkey) AND i.indkey[1] = c.conkey[1]))
        )
      ORDER BY 1`;

    expect(unserved.map(({ key }) => key)).toEqual([]);
  });

  it('holds the text columns that copy an enum to its values', async () => {
    const checks = await prisma.$queryRaw<{ name: string; definition: string }[]>`
      SELECT conname AS name, pg_get_constraintdef(oid) AS definition FROM pg_constraint
      WHERE contype = 'c' AND conname IN (
        'order_fee_mode_check', 'checkout_fee_mode_check', 'order_item_item_type_check',
        'checkout_item_item_type_check', 'invitation_status_check')
      ORDER BY 1`;
    const allows = Object.fromEntries(
      checks.map(({ name, definition }) => [
        name,
        [...definition.matchAll(/'([^']+)'/g)].map(([, value]) => value),
      ]),
    );
    const feeModes = ['ABSORB', 'PASS_ON'];
    const itemTypes = [
      'ADMISSION',
      'MERCHANDISE',
      'PARKING',
      'CAMPING',
      'FOOD_AND_DRINK',
      'UPGRADE',
      'OTHER',
    ];

    expect(allows).toEqual({
      checkout_fee_mode_check: feeModes,
      checkout_item_item_type_check: itemTypes,
      invitation_status_check: ['pending', 'accepted', 'revoked'],
      order_fee_mode_check: feeModes,
      order_item_item_type_check: itemTypes,
    });
  });
});
