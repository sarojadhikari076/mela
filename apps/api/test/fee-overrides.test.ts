import {
  checkoutSchema,
  organizationPlanSchema,
  platformAuditListSchema,
  platformOrganizationPolicySchema,
  problemSchema,
  type CreatedCheckout,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeKhalti } from './support/fake-khalti.js';
import { BUYER_PAYS_MINOR, rupeeCheckout, rupeeSale, type RupeeSale } from './support/rupees.js';

/** Rs 1,500 at a negotiated 3%, in paisa. */
const NEGOTIATED_PAYS_MINOR = 154_500;
const NEGOTIATED = { currency: 'NPR', percentBp: 300, fixedMinor: 0, capMinor: 100_000 };

/**
 * Decisions 491, 494 and 495: an organisation's own terms, and a negotiated fee that reaches new
 * checkouts only, never one a buyer is already in or an order already placed.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let khalti: FakeKhalti;
let sale: RupeeSale;
let admin: Account;
let support: Account;

const http = () => request(app.getHttpServer());
const staff = (account: Account, method: 'get' | 'post' | 'patch', path: string) =>
  http()
    [method](`/v1/platform/organizations/${sale.organizationId}${path}`)
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN);
const policy = async () =>
  platformOrganizationPolicySchema.parse((await staff(support, 'get', '/policy').expect(200)).body);
const nprFee = async () => (await policy()).fees.find(({ currency }) => currency === 'NPR');
const checkout = () => rupeeCheckout(app, sale);
const totalOf = async ({ id, token }: CreatedCheckout) =>
  checkoutSchema.parse(
    (await http().get(`/v1/checkouts/${id}`).set('x-checkout-token', token).expect(200)).body,
  ).total.amountMinor;

/** Pays with Khalti and returns the order the checkout became. */
async function complete(started: CreatedCheckout) {
  const withToken = (call: request.Test) => call.set('x-checkout-token', started.token);

  await withToken(http().post(`/v1/checkouts/${started.id}/payment`)).expect(200);
  khalti.pay(khalti.latestFor(started.id)?.[0] ?? '');
  await withToken(http().post(`/v1/checkouts/${started.id}/payment/confirm`)).expect(200);

  return prisma.order.findUniqueOrThrow({ where: { checkoutId: started.id } });
}

beforeAll(async () => {
  khalti = new FakeKhalti();
  app = await createHttpApp(undefined, undefined, { khalti });
  prisma = app.get(PrismaService);
  sale = await rupeeSale(app);
  admin = await createAccount(app);
  support = await createAccount(app);
  await prisma.user.update({ where: { id: admin.id }, data: { platformRole: 'ADMIN' } });
  await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });
});

afterAll(async () => {
  await app.close();
});

describe('the policy', () => {
  it('reads an established organisation as STANDARD, on the default fee', async () => {
    const described = await policy();

    expect(described.policy).toMatchObject({ trustLevel: 'STANDARD', limitOverrides: {} });
    expect(described.payoutHoldDays).toBe(2);
    expect(await nprFee()).toEqual({
      currency: 'NPR',
      percentBp: 500,
      fixedMinor: 0,
      capMinor: 100_000,
      source: 'DEFAULT',
    });
  });

  it('shows the organiser their own trust level and fees', async () => {
    const plan = organizationPlanSchema.parse(
      (await sale.asOwner('get', '/plan').expect(200)).body,
    );

    expect(plan.trustLevel).toBe('STANDARD');
    expect(plan.fees.find(({ currency }) => currency === 'NPR')?.source).toBe('DEFAULT');
  });

  it('lets only an admin change it, with a reason', async () => {
    await staff(support, 'patch', '/policy')
      .send({ trustLevel: 'STANDARD', reason: 'Sold two events cleanly' })
      .expect(403);
    await staff(admin, 'patch', '/policy').send({ trustLevel: 'STANDARD' }).expect(422);
  });

  it('refuses an override above a limit’s hard ceiling', async () => {
    await staff(admin, 'patch', '/policy')
      .send({ limitOverrides: { eventsLive: 100_000 }, reason: 'More than the code allows' })
      .expect(422);
  });

  it('changes it, logs before and after, and lengthens the hold that follows', async () => {
    await staff(admin, 'patch', '/policy')
      .send({ trustLevel: 'NEW', reason: 'Chargebacks on its first event' })
      .expect(204);

    const described = await policy();
    const log = platformAuditListSchema.parse(
      (
        await http()
          .get('/v1/platform/audit-log?q=chargebacks')
          .set('Cookie', support.cookie)
          .expect(200)
      ).body,
    );

    expect(described.policy.trustLevel).toBe('NEW');
    expect(described.payoutHoldDays).toBe(7);
    expect(log.items[0]).toMatchObject({
      action: 'ORGANIZATION_POLICY_CHANGED',
      targetId: sale.organizationId,
      details: { trustLevel: 'STANDARD → NEW' },
    });
  });
});

describe('a negotiated fee', () => {
  let before: CreatedCheckout;
  let orderBefore: { id: string };

  it('charges the default before there is one, and the order records it', async () => {
    const paidBefore = await checkout();

    // Opened now, paid after the override: it must keep this price.
    before = await checkout();
    expect(await totalOf(before)).toBe(BUYER_PAYS_MINOR);

    const order = await complete(paidBefore);

    orderBefore = order;
    expect(order).toMatchObject({
      totalMinor: BUYER_PAYS_MINOR,
      feePercentBp: 500,
      feeFixedMinor: 0,
      feeCapMinor: 100_000,
    });
  });

  it('refuses one that starts in the past', async () => {
    const response = await staff(admin, 'post', '/fee-overrides')
      .send({ ...NEGOTIATED, validFrom: '2020-01-01T00:00:00.000Z', reason: 'Backdated deal' })
      .expect(422);

    expect(problemSchema.parse(response.body).code).toBe('FEE_OVERRIDE_IN_PAST');
  });

  it('takes effect for new checkouts at once', async () => {
    await staff(admin, 'post', '/fee-overrides')
      .send({ ...NEGOTIATED, reason: 'Season deal for the Dashain series' })
      .expect(204);

    expect(await nprFee()).toMatchObject({ percentBp: 300, source: 'OVERRIDE' });

    const after = await checkout();

    expect(await totalOf(after)).toBe(NEGOTIATED_PAYS_MINOR);
    expect(await complete(after)).toMatchObject({
      totalMinor: NEGOTIATED_PAYS_MINOR,
      feePercentBp: 300,
    });
  });

  it('never reaches a checkout that was already open', async () => {
    expect(await totalOf(before)).toBe(BUYER_PAYS_MINOR);
    expect(await complete(before)).toMatchObject({
      totalMinor: BUYER_PAYS_MINOR,
      feePercentBp: 500,
    });
  });

  it('never changes an order already placed', async () => {
    expect(await prisma.order.findUniqueOrThrow({ where: { id: orderBefore.id } })).toMatchObject({
      totalMinor: BUYER_PAYS_MINOR,
      feePercentBp: 500,
    });
  });
});

describe('a negotiated fee: one at a time, scheduled and ended', () => {
  it('refuses a second one for the same currency and time', async () => {
    const response = await staff(admin, 'post', '/fee-overrides')
      .send({ ...NEGOTIATED, percentBp: 250, reason: 'A second deal on top of the first' })
      .expect(409);

    expect(problemSchema.parse(response.body).code).toBe('FEE_OVERRIDE_OVERLAPS');
  });

  it('lets only one of two overlapping overrides through, however close together', async () => {
    const add = (percentBp: number) =>
      staff(admin, 'post', '/fee-overrides').send({
        currency: 'GBP',
        percentBp,
        fixedMinor: 20,
        capMinor: 400,
        reason: 'Two staff adding a deal at once',
      });
    const statuses = (await Promise.all([add(100), add(120), add(140)])).map(
      ({ status }) => status,
    );

    expect(statuses.filter((status) => status === 204)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(2);
  });

  it('can be scheduled ahead, which changes nothing until it starts, and withdrawn', async () => {
    const validFrom = new Date(Date.now() + 30 * 86_400_000).toISOString();

    await staff(admin, 'post', '/fee-overrides')
      .send({ ...NEGOTIATED, currency: 'AUD', validFrom, reason: 'Starts next month' })
      .expect(204);

    const scheduled = (await policy()).feeOverrides.find(({ currency }) => currency === 'AUD');

    expect(scheduled?.state).toBe('SCHEDULED');
    expect((await policy()).fees.find(({ currency }) => currency === 'AUD')?.source).toBe(
      'DEFAULT',
    );

    await staff(admin, 'post', `/fee-overrides/${scheduled?.id ?? ''}/end`)
      .send({ reason: 'The deal fell through' })
      .expect(204);
    expect((await policy()).feeOverrides.some(({ currency }) => currency === 'AUD')).toBe(false);
  });

  it('ends, logged, and new checkouts go back to the default', async () => {
    const active = (await policy()).feeOverrides.find(({ currency }) => currency === 'NPR');

    await staff(admin, 'post', `/fee-overrides/${active?.id ?? ''}/end`)
      .send({ reason: 'The season deal is over' })
      .expect(204);

    expect((await policy()).feeOverrides.find(({ id }) => id === active?.id)?.state).toBe('ENDED');
    expect(await nprFee()).toMatchObject({ percentBp: 500, source: 'DEFAULT' });
    expect(await totalOf(await checkout())).toBe(BUYER_PAYS_MINOR);
  });
});
