import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { DocumentNumbers, type DocumentSeries } from '../src/modules/invoices/index.js';

import { createAccount, createOrganization } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/**
 * Decision 720: one numbering, many series. An organisation's buyers' invoices and a venue's
 * receipts each count from 1 in every Nepali fiscal year, on series of their own, without gaps, and
 * one organisation's numbers never move another's. `tax-invoices.test.ts` proves invoices number
 * as they always have.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let numbers: DocumentNumbers;

const YEAR = '2083/84';

const take = (organizationId: string, series: DocumentSeries, fiscalYear = YEAR) =>
  prisma.$transaction((transaction) =>
    numbers.next(transaction, { organizationId, series, fiscalYear }),
  );

const many = (count: number, organizationId: string, series: DocumentSeries = 'RECEIPT') =>
  Promise.all(Array.from({ length: count }, () => take(organizationId, series)));

const sorted = (values: number[]) => values.toSorted((a, b) => a - b);
const oneTo = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

// Each with an owner of its own, since one account may own only five (decision 492).
const organization = async () =>
  (await createOrganization(app, await createAccount(app), 'NPR')).id;

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
  numbers = app.get(DocumentNumbers);
});

afterAll(async () => {
  await app.close();
});

describe('a series of numbers', () => {
  it('numbers receipts from 1, apart from the invoices of the same fiscal year', async () => {
    const organizationId = await organization();

    expect(await take(organizationId, 'INVOICE')).toBe(1);
    expect(await take(organizationId, 'INVOICE')).toBe(2);
    expect(await take(organizationId, 'RECEIPT')).toBe(1);
    expect(await take(organizationId, 'INVOICE')).toBe(3);
    expect(await take(organizationId, 'RECEIPT')).toBe(2);
  });

  it('starts again at 1 in the next fiscal year', async () => {
    const organizationId = await organization();

    await take(organizationId, 'RECEIPT');
    await take(organizationId, 'RECEIPT');

    expect(await take(organizationId, 'RECEIPT', '2084/85')).toBe(1);
  });

  it('gives every one of many receipts taken at once its own number, with none skipped', async () => {
    const organizationId = await organization();

    expect(sorted(await many(12, organizationId))).toEqual(oneTo(12));
  });

  it('gives back the number of a payment that rolls back, so the next one takes it', async () => {
    const organizationId = await organization();
    const failed = new Error('The payment failed after its receipt number was taken');

    await take(organizationId, 'RECEIPT');
    await expect(
      prisma.$transaction(async (transaction) => {
        await numbers.next(transaction, { organizationId, series: 'RECEIPT', fiscalYear: YEAR });

        throw failed;
      }),
    ).rejects.toBe(failed);

    expect(await take(organizationId, 'RECEIPT')).toBe(2);
  });

  it('keeps each organisation to its own numbers, even when both take them at once', async () => {
    const first = await organization();
    const second = await organization();
    const [ofFirst, ofSecond] = await Promise.all([many(8, first), many(5, second)]);

    expect(sorted(ofFirst)).toEqual(oneTo(8));
    expect(sorted(ofSecond)).toEqual(oneTo(5));
    expect(
      await prisma.invoiceSequence.findMany({
        where: { organizationId: { in: [first, second] } },
        select: { organizationId: true, series: true, lastNumber: true },
        orderBy: { lastNumber: 'asc' },
      }),
    ).toEqual([
      { organizationId: second, series: 'RECEIPT', lastNumber: 5 },
      { organizationId: first, series: 'RECEIPT', lastNumber: 8 },
    ]);
  });
});
