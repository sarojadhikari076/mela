import {
  occasionBudgetSchema,
  occasionSchema,
  occasionVendorListSchema,
  occasionVendorSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { occasionCodeHandler } from './support/handlers.js';
import { OccasionDoor } from './support/occasion-door.js';

/**
 * K1.6 (doc 24, decision 1111): a family lists every vendor of its function, added by hand with
 * what it agreed and what it paid, and its budget by category. `VENDORS` keeps the list, `MONEY`
 * sees and records the sums; Mela moves none of it.
 */
let app: INestApplication<App>;
let sms: FakeSms;
let handler: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => handler });
const { codeOf, newMobile, dayFromNow } = door;
const lakh = (amount: number) => amount * 100_000 * 100;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  handler = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

afterAll(async () => {
  await app.close();
});

async function bratabandha(token: string) {
  const response = await door
    .as(token)
    .send('post', '', { kind: 'BRATABANDHA', setting: 'UNDECIDED', budgetMinor: lakh(8) })
    .expect(201);

  return occasionSchema.parse(response.body);
}

const addVendor = (token: string, occasionId: string, body: object) =>
  door.as(token).send('post', `/${occasionId}/vendors`, body);

describe('vendors added by hand (K1.6)', () => {
  it('keeps what was agreed and paid, and adds it up', async () => {
    const token = await door.prove();
    const occasion = await bratabandha(token);
    const pandit = occasionVendorSchema.parse(
      (
        await addVendor(token, occasion.id, {
          category: 'PANDIT',
          name: 'Hari Prasad Adhikari',
          phone: '9841234567',
          agreedMinor: lakh(0.25),
        }).expect(201)
      ).body,
    );

    expect(pandit).toMatchObject({
      phone: '+9779841234567',
      agreedMinor: lakh(0.25),
      paidMinor: 0,
    });

    const paid = occasionVendorSchema.parse(
      (
        await door
          .as(token)
          .send('post', `/${occasion.id}/vendors/${pandit.id}/payments`, {
            amountMinor: lakh(0.1),
            paidOn: dayFromNow(0),
            method: 'CASH',
          })
          .expect(201)
      ).body,
    );

    expect(paid.paidMinor).toBe(lakh(0.1));

    await addVendor(token, occasion.id, {
      category: 'CATERING',
      name: 'Valley Caterers',
      agreedMinor: lakh(3),
    }).expect(201);
    await door
      .as(token)
      .send('put', `/${occasion.id}/budget/CATERING`, { plannedMinor: lakh(3.5) })
      .expect(200);

    const list = occasionVendorListSchema.parse(
      (await door.as(token).get(`/${occasion.id}/vendors`).expect(200)).body,
    );

    expect(list.totals).toEqual({
      currency: 'NPR',
      budgetMinor: lakh(8),
      plannedMinor: lakh(3.5),
      agreedMinor: lakh(3.25),
      paidMinor: lakh(0.1),
      owedMinor: lakh(3.15),
    });

    const budget = occasionBudgetSchema.parse(
      (await door.as(token).get(`/${occasion.id}/budget`).expect(200)).body,
    );

    expect(budget.lines).toEqual([
      { category: 'CATERING', plannedMinor: lakh(3.5), agreedMinor: lakh(3), paidMinor: 0 },
      { category: 'PANDIT', plannedMinor: null, agreedMinor: lakh(0.25), paidMinor: lakh(0.1) },
    ]);
  });
});

describe('who sees and records the money (K1.6)', () => {
  it('shows a co-host with VENDORS the list without the money, and keeps the money from them', async () => {
    const token = await door.prove();
    const occasion = await bratabandha(token);
    const mobile = newMobile();

    await door
      .as(token)
      .send('post', `/${occasion.id}/members`, {
        name: 'Sita Didi',
        phone: mobile,
        country: 'NP',
        permissions: ['VENDORS', 'PLAN'],
      })
      .expect(201);

    const vendor = occasionVendorSchema.parse(
      (
        await addVendor(token, occasion.id, {
          category: 'PHOTO_VIDEO',
          name: 'Patan Frames',
          agreedMinor: lakh(1.2),
        }).expect(201)
      ).body,
    );
    const didi = await door.prove(mobile);
    const seen = occasionVendorListSchema.parse(
      (await door.as(didi).get(`/${occasion.id}/vendors`).expect(200)).body,
    );

    expect(seen.totals).toBeNull();
    expect(seen.vendors[0]).toMatchObject({
      name: 'Patan Frames',
      agreedMinor: null,
      payments: null,
    });

    // She adds a vendor, but not a sum, and records no payment.
    await addVendor(didi, occasion.id, {
      category: 'DECOR_TENT',
      name: 'Valley Tent House',
    }).expect(201);

    const priced = await addVendor(didi, occasion.id, {
      category: 'MUSIC',
      name: 'Saptak Panche Baja',
      agreedMinor: lakh(0.5),
    });
    const paying = await door
      .as(didi)
      .send('post', `/${occasion.id}/vendors/${vendor.id}/payments`, {
        amountMinor: 100,
        paidOn: dayFromNow(0),
        method: 'WALLET',
      });

    expect([priced.status, codeOf(priced.body)]).toEqual([403, 'OCCASION_NOT_ALLOWED']);
    expect([paying.status, codeOf(paying.body)]).toEqual([403, 'OCCASION_NOT_ALLOWED']);
    await door.as(didi).get(`/${occasion.id}/budget`).expect(403);

    // The function's budget is the money's too: hidden from her, and not hers to set (1113).
    const read = occasionSchema.parse(
      (await door.as(didi).get(`/${occasion.id}`).expect(200)).body,
    );
    const budgeting = await door
      .as(didi)
      .send('patch', `/${occasion.id}`, { budgetMinor: lakh(80) });

    expect(read.budgetMinor).toBeNull();
    expect([budgeting.status, codeOf(budgeting.body)]).toEqual([403, 'OCCASION_NOT_ALLOWED']);
    await door
      .as(didi)
      .send('patch', `/${occasion.id}`, { title: 'Aarav’s bratabandha' })
      .expect(200);
  });
});

describe('removing vendors and payments (K1.6)', () => {
  it('removes a payment, and a vendor with its payments, and refuses another function’s', async () => {
    const token = await door.prove();
    const occasion = await bratabandha(token);
    const vendor = occasionVendorSchema.parse(
      (await addVendor(token, occasion.id, { category: 'OTHER', name: 'Flowers' }).expect(201))
        .body,
    );
    const withPayment = occasionVendorSchema.parse(
      (
        await door
          .as(token)
          .send('post', `/${occasion.id}/vendors/${vendor.id}/payments`, {
            amountMinor: 50_000,
            paidOn: dayFromNow(0),
            method: 'BANK',
            note: 'Advance',
          })
          .expect(201)
      ).body,
    );
    const [payment] = withPayment.payments ?? [];

    await door
      .as(token)
      .send('delete', `/${occasion.id}/vendors/${vendor.id}/payments/${payment?.id ?? ''}`)
      .expect(204);

    const other = await bratabandha(await door.prove());
    const theirs = await door.as(token).send('delete', `/${other.id}/vendors/${vendor.id}`);

    expect(theirs.status).toBe(404);

    const elsewhere = await door.as(token).send('delete', `/${occasion.id}/vendors/${other.id}`);

    expect([elsewhere.status, codeOf(elsewhere.body)]).toEqual([404, 'OCCASION_VENDOR_NOT_FOUND']);
    await door.as(token).send('delete', `/${occasion.id}/vendors/${vendor.id}`).expect(204);
    await door
      .as(token)
      .send('put', `/${occasion.id}/budget/BRIBES`, { plannedMinor: 1 })
      .expect(400);
  });

  it('refuses a vendor’s number that isn’t a mobile', async () => {
    const token = await door.prove();
    const occasion = await bratabandha(token);
    const landline = await addVendor(token, occasion.id, {
      category: 'VENUE',
      name: 'Ward hall',
      phone: '014412345',
    });

    expect(landline.status).toBe(422);
  });
});
