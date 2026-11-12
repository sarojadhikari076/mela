import { randomUUID } from 'node:crypto';

import { checkoutSchema, currentUserSchema, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { anyAddress, createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeEsewa } from './support/fake-esewa.js';
import { FakeKhalti } from './support/fake-khalti.js';
import { rupeeCheckout, rupeeSale, type RupeeSale } from './support/rupees.js';

/**
 * Decision 498: each feature Mela can switch off for one organisation is refused in the API with
 * 403 `FEATURE_OFF`, left out of what is offered, and shown to the dashboard through `/v1/me`.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let admin: Account;
let sale: RupeeSale;

const http = () => request(app.getHttpServer());
const asOwner = (method: 'get' | 'post', path: string) => sale.asOwner(method, path);

/** Staff switch one feature for this organisation, as the console does. */
const switchFeature = (feature: string, isOn: boolean | null) =>
  http()
    .patch(`/v1/platform/organizations/${sale.organizationId}/policy`)
    .set('Cookie', admin.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send({
      featureOverrides: isOn === null ? {} : { [feature]: isOn },
      reason: 'Testing what a switch does',
    })
    .expect(204);

const featuresInMe = async () => {
  const me = currentUserSchema.parse(
    (await http().get('/v1/me').set('Cookie', sale.owner.cookie).expect(200)).body,
  );

  return me.memberships.find(({ id }) => id === sale.organizationId)?.features;
};

const view = async () => {
  const { id, token } = await rupeeCheckout(app, sale);

  return checkoutSchema.parse(
    (await http().get(`/v1/checkouts/${id}`).set('x-checkout-token', token).expect(200)).body,
  );
};

const refused = (body: unknown) => problemSchema.parse(body);

beforeAll(async () => {
  app = await createHttpApp(undefined, undefined, {
    khalti: new FakeKhalti(),
    esewa: new FakeEsewa(),
  });
  prisma = app.get(PrismaService);
  sale = await rupeeSale(app);
  admin = await createAccount(app);
  await prisma.user.update({ where: { id: admin.id }, data: { platformRole: 'ADMIN' } });
});

afterAll(async () => {
  await app.close();
});

describe('a switch Mela turns off for one organisation', () => {
  it('starts with everything on, which the dashboard reads from /v1/me', async () => {
    expect(await featuresInMe()).toMatchObject({ guestLists: true, boxOffice: true, sms: true });
  });

  it('refuses guest lists while they are off, and lets them back', async () => {
    const guests = () => asOwner('get', `/events/${sale.event.id}/guests`);

    await switchFeature('guestLists', false);

    const response = await guests().expect(403);

    expect(refused(response.body)).toMatchObject({
      code: 'FEATURE_OFF',
      meta: { feature: 'guestLists' },
    });
    expect((await featuresInMe())?.guestLists).toBe(false);

    await switchFeature('guestLists', null);
    await guests().expect(200);
  });

  it('closes the box office', async () => {
    await switchFeature('boxOffice', false);
    expect(refused((await asOwner('get', '/box-office/events').expect(403)).body).code).toBe(
      'FEATURE_OFF',
    );
    await switchFeature('boxOffice', null);
  });

  it('offers buyers only the payment providers still on', async () => {
    expect((await view()).paymentProviders).toEqual(['KHALTI', 'ESEWA']);

    await switchFeature('khalti', false);
    expect((await view()).paymentProviders).toEqual(['ESEWA']);

    await switchFeature('khalti', null);
  });

  it('stops checkout offering tickets by SMS', async () => {
    expect((await view()).sms).not.toBeNull();

    await switchFeature('sms', false);
    expect((await view()).sms).toBeNull();

    await switchFeature('sms', null);
  });

  it('refuses a buyer’s report with attendee reports off', async () => {
    await switchFeature('attendeeReports', false);

    const response = await http()
      .post(`/v1/events/${sale.event.slug}/issues`)
      .set('X-Forwarded-For', anyAddress())
      .send({
        kind: 'LOST_ITEM',
        summary: 'Lost a blue rucksack',
        details: 'It has a laptop inside.',
        item: 'Blue rucksack',
        location: 'Main stage bar',
        when: 'About 9pm on Saturday',
        name: 'Ada Byron',
        email: `ada-${randomUUID()}@example.com`,
        phone: '07700 900123',
      })
      .expect(403);

    expect(refused(response.body).code).toBe('FEATURE_OFF');
    await switchFeature('attendeeReports', null);
  });

  it('keeps an event off the listing while discovery is off, and changes nothing', async () => {
    await switchFeature('discovery', false);

    const response = await http()
      .post(`/v1/platform/events/${sale.event.id}/discovery`)
      .set('Cookie', admin.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ decision: 'APPROVED' })
      .expect(403);

    expect(refused(response.body).code).toBe('FEATURE_OFF');
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: sale.event.id } })).discovery,
    ).not.toBe('APPROVED');
    await switchFeature('discovery', null);
  });
});
