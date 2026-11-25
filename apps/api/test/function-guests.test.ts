import {
  familyGuestsSchema,
  householdInvitationSchema,
  householdSchema,
  INVITE_TOKEN_HEADER,
  occasionMemberSchema,
  occasionSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { FUNCTIONS_ORGANIZATION_ID } from '#core/occasion-scope/functions-organization.js';

import { OCCASION_CHANGED_TOPIC } from '../src/modules/occasions/index.js';

import { createAccount } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { functionFollower, occasionCodeHandler } from './support/handlers.js';
import { MelaPushDesk } from './support/mela-push-desk.js';
import { OccasionDoor } from './support/occasion-door.js';
import { pushesTo } from './support/push-desk.js';

/**
 * K1.4's passes at home (ADR 0013, decision 1121): a function no palace booking stands behind keeps
 * a guest list as a palace's family does, each household its own link and answer, and a pass for
 * the gate once it has a day, issued in Mela's own functions organisation. Its links go from the
 * family's phone: Mela texts a household only on a venue's plan.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let handler: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => handler });
const desk = new MelaPushDesk(() => app);
const { codeOf, newMobile, dayFromNow } = door;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  handler = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

afterAll(async () => {
  await app.close();
});

/** A puja the host starts, at home in the first local level, on a day if given. */
async function puja(date: string | null = dayFromNow(20), hostMobile = newMobile()) {
  const token = await door.prove(hostMobile);
  const { id: localLevelId } = await prisma.localLevel.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const occasion = occasionSchema.parse(
    (
      await door
        .as(token)
        .send('post', '', {
          kind: 'PUJA',
          title: 'Satyanarayan puja',
          setting: 'HOME',
          place: { localLevelId, ward: 4 },
          date,
        })
        .expect(201)
    ).body,
  );

  return { token, occasion, localLevelId };
}

const invite = async (token: string, occasionId: string, name = 'Thapa family', invited = 4) =>
  householdSchema.parse(
    (
      await door
        .as(token)
        .send('post', `/${occasionId}/households`, { name, invited, phone: '', country: 'NP' })
        .expect(201)
    ).body,
  );

/** A household's own link, opened and answered as its page does. */
function linkOf(link: string) {
  const url = new URL(link);
  const id = url.pathname.split('/').at(-1) ?? '';
  const key = url.hash.slice(1);

  return {
    open: async () =>
      householdInvitationSchema.parse(
        (
          await door
            .http()
            .get(`/v1/household-invitations/${id}`)
            .set(INVITE_TOKEN_HEADER, key)
            .expect(200)
        ).body,
      ),
    answer: (count: number) =>
      door
        .http()
        .put(`/v1/household-invitations/${id}/rsvp`)
        .set(INVITE_TOKEN_HEADER, key)
        .send({ count }),
  };
}

describe('a function at home’s guests (decision 1121)', () => {
  it('invites households, each with its own link, and counts their answers', async () => {
    const { token, occasion, localLevelId } = await puja();
    const thapa = await invite(token, occasion.id);

    await invite(token, occasion.id, 'Rai family', 2);

    const invitation = await linkOf(thapa.link).open();

    expect(invitation).toMatchObject({
      householdName: 'Thapa family',
      invited: 4,
      familyName: 'Satyanarayan puja',
      date: occasion.date,
      venueName: '',
      rsvp: null,
      isOpen: true,
      guaranteeBy: null,
      planned: { kind: 'PUJA', setting: 'HOME', place: { localLevelId, ward: 4 } },
    });

    await linkOf(thapa.link).answer(3).expect(200);

    const guests = familyGuestsSchema.parse(
      (await door.as(token).get(`/${occasion.id}/guests`).expect(200)).body,
    );

    expect(guests.headcount).toMatchObject({ households: 2, invited: 6, coming: 3, awaiting: 1 });
    expect(guests.canText).toBe(false);
  });

  it('gives a household coming its pass in Mela’s functions organisation, once there is a day', async () => {
    const { token, occasion } = await puja(null);
    const household = await invite(token, occasion.id);
    const link = linkOf(household.link);

    await link.answer(2).expect(200);
    expect((await link.open()).pass).toBeNull();

    await door
      .as(token)
      .send('patch', `/${occasion.id}`, { date: dayFromNow(9) })
      .expect(200);

    const { pass } = await link.open();

    expect(pass).toMatchObject({ admits: 4 });
    expect(
      await prisma.functionEvent.findFirst({
        where: { occasionId: occasion.id },
        select: { organizationId: true, bookingId: true },
      }),
    ).toEqual({ organizationId: FUNCTIONS_ORGANIZATION_ID, bookingId: null });
  });

  it('revokes the passes when the function is called off', async () => {
    const { token, occasion } = await puja();
    const household = await invite(token, occasion.id);

    await linkOf(household.link).answer(1).expect(200);

    const { passOrderId } = await prisma.household.findUniqueOrThrow({
      where: { id: household.id },
    });

    await door.as(token).send('post', `/${occasion.id}/cancel`).expect(200);

    const changed = await prisma.outboxEvent.findFirstOrThrow({
      where: {
        topic: OCCASION_CHANGED_TOPIC,
        payload: { path: ['occasionId'], equals: occasion.id },
      },
      orderBy: { id: 'desc' },
    });

    await functionFollower(app).followOccasion(changed.payload);

    expect(
      await prisma.issuedTicket.findMany({
        where: { orderId: passOrderId ?? '' },
        select: { status: true },
      }),
    ).toEqual([{ status: 'VOID' }]);
    expect((await linkOf(household.link).open()).pass).toBeNull();
  });
});

describe('a function at home’s host and links (decision 1121)', () => {
  it('tells the host on Mela when a household answers, opening the function’s guests', async () => {
    const hostMobile = newMobile();
    const { token, occasion } = await puja(dayFromNow(20), hostMobile);
    const household = await invite(token, occasion.id);
    const host = await createAccount(app);

    await prisma.buyerContact.create({
      data: { userId: host.id, kind: 'PHONE', value: `+977${hostMobile}`, provedAt: new Date() },
    });
    await desk.register(host).expect(200);
    await desk.deliver();
    await linkOf(household.link).answer(2).expect(200);

    expect(pushesTo(await desk.deliver(), host)).toEqual([
      expect.objectContaining({
        body: expect.stringContaining('Thapa family') as string,
        data: expect.objectContaining({ path: `/occasion/${occasion.id}/guests` }) as object,
      }),
    ]);
  });

  it('texts no household: its links go from the family’s phone', async () => {
    const { token, occasion } = await puja();
    const household = await door
      .as(token)
      .send('post', `/${occasion.id}/households`, {
        name: 'Karki family',
        invited: 3,
        phone: '9841234567',
        country: 'NP',
      })
      .expect(201);
    const texting = await door
      .as(token)
      .send('post', `/${occasion.id}/households/${(household.body as { id: string }).id}/text`);

    expect([texting.status, codeOf(texting.body)]).toEqual([409, 'GUESTS_NOT_TEXTED']);
    expect(sms.sent.filter(({ to }) => to === '+9779841234567')).toEqual([]);
  });

  it('is the host’s and a co-host’s with GUESTS, and nobody else’s', async () => {
    const { token, occasion } = await puja();
    const add = async (permissions: string[]) => {
      const mobile = newMobile();

      occasionMemberSchema.parse(
        (
          await door
            .as(token)
            .send('post', `/${occasion.id}/members`, {
              name: 'Ram Mama',
              phone: mobile,
              country: 'NP',
              permissions,
            })
            .expect(201)
        ).body,
      );

      return door.prove(mobile);
    };
    const withGuests = await add(['GUESTS']);
    const withPlan = await add(['PLAN']);

    await door.as(withGuests).get(`/${occasion.id}/guests`).expect(200);

    const refused = await door.as(withPlan).get(`/${occasion.id}/guests`);

    expect([refused.status, codeOf(refused.body)]).toEqual([403, 'OCCASION_NOT_ALLOWED']);
    await door
      .as(await door.prove())
      .get(`/${occasion.id}/guests`)
      .expect(404);
  });
});
