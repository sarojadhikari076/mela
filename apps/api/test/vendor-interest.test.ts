import { randomInt, randomUUID } from 'node:crypto';

import {
  buyerDataExportSchema,
  platformVendorInterestListSchema,
  problemSchema,
  vendorInterestReceiptSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import type { BuyerDataCodeHandler } from '../src/modules/privacy/application/buyer-data-code.handler.js';

import { anyAddress, createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { lookupCodeHandlers } from './support/handlers.js';

/**
 * Decision 1104: vendors join the waitlist from the storefront's `/vendors` page or the owner's
 * visits, one row a number, read by staff with how many offer each service where, and reached by
 * the vendor's own export and erasure.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let support: Account;
let outsider: Account;
let handler: BuyerDataCodeHandler;
const emails = fakeEmails();

/** A Nepal Telecom mobile no other test uses: 984 and seven digits. */
const mobile = () => `984${String(randomInt(1_000_000, 9_999_999))}`;
const e164 = (local: string) => `+977${local}`;
const address = () => `vendor-${randomUUID().slice(0, 8)}@example.com`;

const vendor = (overrides: object = {}) => ({
  name: 'Ram Shrestha',
  business: 'Patan Frames',
  phone: mobile(),
  categories: ['PHOTO_VIDEO'],
  area: 'LALITPUR',
  link: 'facebook.com/patanframes',
  language: 'ne',
  ...overrides,
});

const http = () => request(app.getHttpServer());
const join = (body: object) =>
  http().post('/v1/vendor-interest').set('X-Forwarded-For', anyAddress()).send(body);
const staff = (query = '', account = support) =>
  http()
    .get(`/v1/platform/vendor-interest${query}`)
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN);
const rowOf = (phone: string) => prisma.vendorInterest.findUnique({ where: { phone } });

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
  support = await createAccount(app);
  outsider = await createAccount(app);
  await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });
  ({ buyerData: handler } = lookupCodeHandlers(app, emails.sender));
});

beforeEach(() => {
  emails.reset();
});

afterAll(async () => {
  await app.close();
});

describe('a vendor joins the waitlist', () => {
  it('keeps the number as Mela stores a mobile, and what they offer where', async () => {
    const body = vendor();
    const receipt = vendorInterestReceiptSchema.parse((await join(body).expect(201)).body);

    expect(receipt).toEqual({ received: true });
    expect(await rowOf(e164(body.phone))).toMatchObject({
      name: 'Ram Shrestha',
      business: 'Patan Frames',
      categories: ['PHOTO_VIDEO'],
      area: 'LALITPUR',
      town: '',
      link: 'https://facebook.com/patanframes',
      source: 'WEB',
      language: 'ne',
    });
  });

  it('updates the one row when the same number sends again, keeping when it first asked', async () => {
    const phone = mobile();

    await join(vendor({ phone })).expect(201);
    const first = await rowOf(e164(phone));

    await join(
      vendor({ phone: `+977 ${phone}`, categories: ['PHOTO_VIDEO', 'MAKEUP_MEHENDI'] }),
    ).expect(201);

    expect(await prisma.vendorInterest.count({ where: { phone: e164(phone) } })).toBe(1);
    expect(await rowOf(e164(phone))).toMatchObject({
      categories: ['PHOTO_VIDEO', 'MAKEUP_MEHENDI'],
      createdAt: first?.createdAt,
    });
  });

  it('tells a bot that filled the hidden field the same, and keeps nothing', async () => {
    const phone = mobile();
    const receipt = (await join(vendor({ phone, website: 'https://spam.example' })).expect(201))
      .body as unknown;

    expect(receipt).toEqual({ received: true });
    expect(await rowOf(e164(phone))).toBeNull();
  });

  it('refuses a number Mela couldn’t text, such as a Kathmandu landline', async () => {
    const response = await join(vendor({ phone: '01-4412345' })).expect(422);

    expect(problemSchema.parse(response.body).code).toBe('PHONE_NOT_TEXTABLE');
  });

  it('keeps the town only for a vendor based outside the Valley', async () => {
    const phone = mobile();

    await join(vendor({ phone, area: 'ELSEWHERE', town: 'Pokhara', source: 'VISIT' })).expect(201);
    await join(vendor({ area: 'KATHMANDU', town: 'Kirtipur' })).expect(201);

    expect(await rowOf(e164(phone))).toMatchObject({ town: 'Pokhara', source: 'VISIT' });
    await join(vendor({ area: 'ELSEWHERE' })).expect(422);
  });

  it('refuses a form with no service, or a field it doesn’t know', async () => {
    await join(vendor({ categories: [] })).expect(422);
    await join(vendor({ isVerified: true })).expect(422);
  });
});

describe('staff read the waitlist', () => {
  it('lists it newest first, with how many offer each service everywhere and in the Valley', async () => {
    const inValley = mobile();
    const outside = mobile();

    await join(vendor({ phone: inValley, categories: ['PANDIT'], area: 'BHAKTAPUR' })).expect(201);
    await join(
      vendor({ phone: outside, categories: ['PANDIT'], area: 'ELSEWHERE', town: 'Butwal' }),
    ).expect(201);

    const page = platformVendorInterestListSchema.parse(
      (await staff('?category=PANDIT&pageSize=100').expect(200)).body,
    );
    const pandits = page.counts.byCategory.find(({ category }) => category === 'PANDIT');
    const phones = page.items.map(({ phone }) => phone);

    expect(phones.indexOf(e164(outside))).toBeLessThan(phones.indexOf(e164(inValley)));
    expect(page.items.every(({ categories }) => categories.includes('PANDIT'))).toBe(true);
    expect(pandits?.total).toBe(
      await prisma.vendorInterest.count({ where: { categories: { has: 'PANDIT' } } }),
    );
    expect(pandits?.inValley).toBe(
      await prisma.vendorInterest.count({
        where: { categories: { has: 'PANDIT' }, area: { not: 'ELSEWHERE' } },
      }),
    );
    expect(page.counts.byCategory).toHaveLength(9);
  });

  it('shows it to platform staff only, and is no page at all to anyone else', async () => {
    await staff('', outsider).expect(404);
    await http().get('/v1/platform/vendor-interest').expect(401);
  });
});

describe('a vendor’s own data', () => {
  async function codeFor(email: string, purpose: 'access' | 'erasure') {
    await handler.handle({ email, purpose });

    return (
      emails.send.mock.calls.findLast(([sent]) => sent.to === email)?.[0].subject.slice(0, 6) ?? ''
    );
  }

  it('is in the export of the address they gave, and its erasure takes the row', async () => {
    const email = address();
    const phone = mobile();

    await join(vendor({ phone, email })).expect(201);

    const exported = buyerDataExportSchema.parse(
      (
        await http()
          .post('/v1/buyer-data/export')
          .send({ email, code: await codeFor(email, 'access') })
          .expect(200)
      ).body,
    );

    expect(exported.vendorInterest).toEqual([
      expect.objectContaining({ phone: e164(phone), business: 'Patan Frames', email }),
    ]);

    await http()
      .post('/v1/buyer-data/erasure')
      .send({ email, code: await codeFor(email, 'erasure') })
      .expect(200);

    expect(await rowOf(e164(phone))).toBeNull();
  });
});
