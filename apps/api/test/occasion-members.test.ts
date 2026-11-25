import {
  buyerDataExportSchema,
  COHOSTS_ADDED_A_DAY,
  MAX_COHOSTS,
  occasionListSchema,
  occasionMemberListSchema,
  occasionMemberSchema,
  occasionSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { lookupCodeHandlers, occasionCodeHandler } from './support/handlers.js';
import { OccasionDoor } from './support/occasion-door.js';

/**
 * K1.2 (ADR 0013, decision 1109): the host adds up to ten co-hosts by name and mobile, each
 * proving their own number and seeing only what the host chose; the host changes and removes
 * them, a co-host may leave, and the host stays. Twenty added a day at most, across functions.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let handler: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => handler });
const { codeOf, newMobile } = door;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  handler = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

afterAll(async () => {
  await app.close();
});

async function hostWithFunction() {
  const token = await door.prove();
  const response = await door
    .as(token)
    .send('post', '', { kind: 'BRATABANDHA', setting: 'UNDECIDED' })
    .expect(201);

  return { token, occasion: occasionSchema.parse(response.body) };
}

const addCohost = (token: string, occasionId: string, mobile: string, permissions: string[] = []) =>
  door.as(token).send('post', `/${occasionId}/members`, {
    name: 'Ram Mama',
    phone: mobile,
    country: 'NP',
    permissions,
  });

describe('co-hosts (K1.2)', () => {
  it('lets a co-host see the function, and do only what the host chose', async () => {
    const { token, occasion } = await hostWithFunction();
    const mobile = newMobile();
    const added = occasionMemberSchema.parse(
      (await addCohost(token, occasion.id, mobile, ['GATE']).expect(201)).body,
    );

    expect(added).toMatchObject({ role: 'COHOST', name: 'Ram Mama', permissions: ['GATE'] });

    const cohost = await door.prove(mobile);
    const [listed] = occasionListSchema.parse(
      (await door.as(cohost).get().expect(200)).body,
    ).occasions;

    expect(listed?.access).toEqual({
      memberId: added.id,
      role: 'COHOST',
      name: 'Ram Mama',
      permissions: ['GATE'],
    });

    await door.as(cohost).get(`/${occasion.id}`).expect(200);

    const plan = await door.as(cohost).send('patch', `/${occasion.id}`, { title: 'Mine now' });

    expect([plan.status, codeOf(plan.body)]).toEqual([403, 'OCCASION_NOT_ALLOWED']);
    await door.as(cohost).get(`/${occasion.id}/members`).expect(403);

    // The host gives them the plan; the next request reads it afresh.
    await door
      .as(token)
      .send('patch', `/${occasion.id}/members/${added.id}`, { permissions: ['GATE', 'PLAN'] })
      .expect(200);
    await door
      .as(cohost)
      .send('patch', `/${occasion.id}`, { title: 'Aarav’s bratabandha' })
      .expect(200);

    const members = occasionMemberListSchema.parse(
      (await door.as(token).get(`/${occasion.id}/members`).expect(200)).body,
    ).members;

    expect(members.map(({ role, name }) => [role, name])).toEqual([
      ['HOST', ''],
      ['COHOST', 'Ram Mama'],
    ]);
  });

  it('shuts a removed co-host out on their next request, and keeps the host', async () => {
    const { token, occasion } = await hostWithFunction();
    const mobile = newMobile();
    const added = occasionMemberSchema.parse(
      (await addCohost(token, occasion.id, mobile).expect(201)).body,
    );
    const cohost = await door.prove(mobile);
    const [host] = occasionMemberListSchema.parse(
      (await door.as(token).get(`/${occasion.id}/members`).expect(200)).body,
    ).members;

    await door.as(token).send('delete', `/${occasion.id}/members/${added.id}`).expect(204);

    const gone = await door.as(cohost).get(`/${occasion.id}`);

    expect([gone.status, codeOf(gone.body)]).toEqual([404, 'OCCASION_NOT_FOUND']);

    const removingHost = await door
      .as(token)
      .send('delete', `/${occasion.id}/members/${host?.id ?? ''}`);

    expect([removingHost.status, codeOf(removingHost.body)]).toEqual([409, 'HOST_STAYS']);

    // Removed, not deleted: the family keeps its history.
    expect(await prisma.occasionMember.findUnique({ where: { id: added.id } })).toMatchObject({
      removedAt: expect.any(Date) as Date,
    });
  });

  it('lets a co-host leave, and never the host', async () => {
    const { token, occasion } = await hostWithFunction();
    const mobile = newMobile();

    await addCohost(token, occasion.id, mobile).expect(201);

    const cohost = await door.prove(mobile);

    await door.as(cohost).send('post', `/${occasion.id}/leave`).expect(204);
    await door.as(cohost).get(`/${occasion.id}`).expect(404);

    const hostLeaving = await door.as(token).send('post', `/${occasion.id}/leave`);

    expect([hostLeaving.status, codeOf(hostLeaving.body)]).toEqual([409, 'HOST_STAYS']);
  });
});

describe('who may be added (K1.2)', () => {
  it('refuses a number already on the function, the host’s included', async () => {
    const { token, occasion } = await hostWithFunction();
    const mobile = newMobile();

    await addCohost(token, occasion.id, mobile).expect(201);

    const again = await addCohost(token, occasion.id, mobile);

    expect([again.status, codeOf(again.body)]).toEqual([409, 'MEMBER_EXISTS']);

    const hostPhone = (
      await prisma.occasionMember.findFirstOrThrow({
        where: { occasionId: occasion.id, role: 'HOST' },
      })
    ).phone.slice(4);
    const self = await addCohost(token, occasion.id, hostPhone);

    expect([self.status, codeOf(self.body)]).toEqual([409, 'MEMBER_EXISTS']);
  });

  it(`holds ${String(MAX_COHOSTS)} co-hosts a function, and ${String(COHOSTS_ADDED_A_DAY)} a host a day`, async () => {
    const { token, occasion } = await hostWithFunction();

    await Promise.all(
      Array.from({ length: MAX_COHOSTS }, () => addCohost(token, occasion.id, newMobile())),
    );

    const eleventh = await addCohost(token, occasion.id, newMobile());

    expect([eleventh.status, codeOf(eleventh.body)]).toEqual([422, 'MEMBER_LIMIT']);
    expect(
      await prisma.occasionMember.count({ where: { occasionId: occasion.id, role: 'COHOST' } }),
    ).toBe(MAX_COHOSTS);

    const second = occasionSchema.parse(
      (await door.as(token).send('post', '', { kind: 'PUJA', setting: 'UNDECIDED' }).expect(201))
        .body,
    );

    for (let added = MAX_COHOSTS; added < COHOSTS_ADDED_A_DAY; added += 1) {
      await addCohost(token, second.id, newMobile()).expect((response) => {
        expect([201, 422]).toContain(response.status);
      });
    }

    const third = occasionSchema.parse(
      (await door.as(token).send('post', '', { kind: 'PASNI', setting: 'UNDECIDED' }).expect(201))
        .body,
    );
    const tooMany = await addCohost(token, third.id, newMobile());

    expect([tooMany.status, codeOf(tooMany.body)]).toEqual([429, 'MEMBER_DAILY_LIMIT']);
  });

  it('texts a code to a co-host abroad only once a host has added them', async () => {
    const { token, occasion } = await hostWithFunction();
    const ukMobile = '07911123457';
    const texted = () => sms.sent.filter(({ to }) => to === '+447911123457').length;

    await door.askCode(ukMobile, 'GB');
    expect(texted()).toBe(0);

    await door
      .as(token)
      .send('post', `/${occasion.id}/members`, {
        name: 'Sita Didi',
        phone: ukMobile,
        country: 'GB',
        permissions: [],
      })
      .expect(201);
    // A minute between codes for one number: the first request sent nothing, so none is waiting.
    await door.askCode(ukMobile, 'GB');
    expect(texted()).toBe(1);
  });
});

describe('a co-host’s own data (decision 1113)', () => {
  it('exports that they help with a function, not what the host keeps in it, and erases only them', async () => {
    const { token, occasion } = await hostWithFunction();
    const mobile = newMobile();
    const phone = `+977${mobile}`;
    const added = occasionMemberSchema.parse(
      (await addCohost(token, occasion.id, mobile, ['MONEY']).expect(201)).body,
    );
    const { buyerData } = lookupCodeHandlers(app, fakeEmails().sender, sms.sender);
    const codeFor = async (purpose: 'access' | 'erasure') => {
      await buyerData.handle({ phone, purpose });

      return sms.codeFor(mobile) ?? '';
    };
    const exportOf = async () =>
      buyerDataExportSchema.parse(
        (
          await door
            .http()
            .post('/v1/buyer-data/export')
            .send({ phone: mobile, country: 'NP', code: await codeFor('access') })
            .expect(200)
        ).body,
      ).occasions;
    const minimal = { role: 'COHOST', kind: 'BRATABANDHA', ceremonies: [], vendors: [] };

    expect(await exportOf()).toEqual([expect.objectContaining(minimal)]);

    // Removed, they keep only the line that they once helped.
    await door.as(token).send('delete', `/${occasion.id}/members/${added.id}`).expect(204);
    expect(await exportOf()).toEqual([expect.objectContaining(minimal)]);

    await door
      .http()
      .post('/v1/buyer-data/erasure')
      .send({ phone: mobile, country: 'NP', code: await codeFor('erasure') })
      .expect(200);

    expect(await prisma.occasionMember.count({ where: { phone } })).toBe(0);
    expect(await prisma.occasion.findUnique({ where: { id: occasion.id } })).not.toBeNull();
  });
});
