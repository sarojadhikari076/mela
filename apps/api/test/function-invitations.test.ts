import { randomUUID } from 'node:crypto';

import { accountInvitationListSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { AccountMobiles } from './support/account-mobiles.js';
import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { occasionCodeHandler } from './support/handlers.js';
import { anAddress, InvitationDesk, keyOf } from './support/invitation-desk.js';
import { OccasionDoor } from './support/occasion-door.js';
import { PushDesk, pushesTo } from './support/push-desk.js';

/**
 * "Send invitations" (ADR 0015): each household not yet sent is queued once, when Mela has a way
 * to reach it by the worker's own rule, and the rest are counted. One whose mobile or address a
 * Mela account proved is delivered to that account, as a push and in its own Invitations, and to
 * nobody else's.
 */
let app: INestApplication<App>;
let sms: FakeSms;
let occasionCodes: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => occasionCodes });
const desk = new InvitationDesk({ app: () => app, door });
const mobiles = new AccountMobiles({ app: () => app, sms: () => sms });
const phones = new PushDesk(() => app);
const { codeOf, newMobile, dayFromNow } = door;
const { puja, add, send, sent, queued, queuedHouseholds, deliver, householdOn, expo } = desk;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  occasionCodes = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

beforeEach(() => {
  desk.emails.reset();
  expo.sent = [];
});

afterAll(async () => {
  await app.close();
});

const invitationsOf = async (account: Account) =>
  accountInvitationListSchema.parse(
    (await mobiles.as(account).get('/account/invitations').expect(200)).body,
  ).invitations;

/** Texts that carry a household's own link. */
const textsWith = (link: string) => sms.sent.filter(({ text }) => text.includes(keyOf(link)));

describe('sending a function’s invitations (ADR 0015)', () => {
  it('queues each household not yet sent that Mela can reach, counts the rest, and none twice', async () => {
    const { token, occasionId } = await puja();
    const rai = await add(token, occasionId, { name: 'Rai family', email: anAddress() });
    const gurung = await add(token, occasionId, {
      name: 'Gurung family',
      phone: newMobile(),
      email: anAddress(),
    });

    // A mobile alone that no account proved, at a function that doesn't text, and one with neither.
    await add(token, occasionId, { name: 'Karki family', phone: newMobile() });
    await add(token, occasionId, { name: 'Sanu didi' });

    expect(await sent(token, occasionId)).toEqual({ queued: 2, unreachable: 2 });
    expect((await queuedHouseholds(occasionId)).toSorted()).toEqual([rai.id, gurung.id].toSorted());

    // Pressed again before the worker has run: nothing more is written.
    expect(await sent(token, occasionId)).toEqual({ queued: 2, unreachable: 2 });
    expect(await queued(occasionId)).toHaveLength(2);

    // Once they are delivered, Send has only the two it can't reach left.
    await deliver(occasionId);
    expect(await sent(token, occasionId)).toEqual({ queued: 0, unreachable: 2 });
    expect(await queued(occasionId)).toHaveLength(2);
  });

  it('counts a mobile alone at home as unreachable until a Mela account proves it', async () => {
    const { token, occasionId } = await puja();
    const mobile = newMobile();
    const thapa = await add(token, occasionId, { phone: mobile });

    // The guest list says so before anyone presses Send, by the same rule (decision 1133).
    expect((await householdOn(token, occasionId, thapa.id))?.reachable).toBe(false);
    expect(await sent(token, occasionId)).toEqual({ queued: 0, unreachable: 1 });
    expect(await queued(occasionId)).toEqual([]);

    const guest = await mobiles.signIn(mobile);

    await phones.register(guest, { app: 'mobile' }).expect(200);
    expect((await householdOn(token, occasionId, thapa.id))?.reachable).toBe(true);
    expect(await sent(token, occasionId)).toEqual({ queued: 1, unreachable: 0 });
    await deliver(occasionId);

    expect(pushesTo(expo.sent, guest)).toEqual([
      expect.objectContaining({
        title: 'Satyanarayan puja',
        data: { userId: guest.id, path: `/invitation/${thapa.id}?token=${keyOf(thapa.link)}` },
      }),
    ]);
    expect((await householdOn(token, occasionId, thapa.id))?.sent?.via).toBe('APP');
    expect(textsWith(thapa.link)).toEqual([]);
    expect((await invitationsOf(guest)).map(({ householdId }) => householdId)).toEqual([thapa.id]);
  });

  it('sends only the households named, each the function’s own', async () => {
    const ours = await puja();
    const theirs = await puja();
    const rai = await add(ours.token, ours.occasionId, { email: anAddress() });

    await add(ours.token, ours.occasionId, { name: 'Gurung family', email: anAddress() });

    const stranger = await add(theirs.token, theirs.occasionId, { email: anAddress() });

    for (const householdIds of [[stranger.id], [rai.id, randomUUID()]]) {
      const refused = await send(ours.token, ours.occasionId, { householdIds });

      expect([refused.status, codeOf(refused.body)]).toEqual([404, 'HOUSEHOLD_NOT_FOUND']);
    }

    expect(await queued(ours.occasionId)).toEqual([]);
    expect(await sent(ours.token, ours.occasionId, { householdIds: [rai.id] })).toEqual({
      queued: 1,
      unreachable: 0,
    });
    expect(await queuedHouseholds(ours.occasionId)).toEqual([rai.id]);
  });

  it('refuses a function called off or done', async () => {
    const called = await puja();
    const done = await puja();

    await add(called.token, called.occasionId, { email: anAddress() });
    await add(done.token, done.occasionId, { email: anAddress() });
    await door.as(called.token).send('post', `/${called.occasionId}/cancel`).expect(200);
    await app
      .get(PrismaService)
      .occasion.update({ where: { id: done.occasionId }, data: { status: 'DONE' } });

    for (const { token, occasionId } of [called, done]) {
      const refused = await send(token, occasionId);

      expect([refused.status, codeOf(refused.body)]).toEqual([409, 'OCCASION_NOT_PLANNING']);
      expect(await queued(occasionId)).toEqual([]);
    }
  });
});

describe('an invitation delivered to a Mela account (ADR 0015)', () => {
  it('goes to the account that proved the household’s address, in its Invitations alone', async () => {
    const guest = await createAccount(app);
    const stranger = await createAccount(app);

    await phones.register(guest, { app: 'mobile' }).expect(200);
    await phones.register(stranger, { app: 'mobile' }).expect(200);

    const { token, occasionId, localLevelId } = await puja();
    const rai = await add(token, occasionId, { name: 'Rai family', email: guest.email });

    await sent(token, occasionId);
    await deliver(occasionId);

    expect(pushesTo(expo.sent, guest)).toHaveLength(1);
    expect(pushesTo(expo.sent, stranger)).toEqual([]);
    expect(desk.emailsTo(guest.email)).toEqual([]);

    const sentAs = (await householdOn(token, occasionId, rai.id))?.sent;

    expect(sentAs).toEqual({ at: expect.any(String) as string, via: 'APP' });
    expect(await invitationsOf(guest)).toEqual([
      {
        householdId: rai.id,
        link: rai.link,
        token: keyOf(rai.link),
        householdName: 'Rai family',
        invited: 4,
        rsvp: null,
        function: {
          name: 'Satyanarayan puja',
          kind: 'PUJA',
          date: dayFromNow(20),
          setting: 'HOME',
          place: { localLevelId, ward: 4 },
          venueName: null,
        },
        sentAt: sentAs?.at,
        sentVia: 'APP',
      },
    ]);
    expect((await invitationsOf(stranger)).map(({ householdId }) => householdId)).not.toContain(
      rai.id,
    );
  });

  it('pushes nothing to an account that switched invitations off, which still has it', async () => {
    const guest = await createAccount(app);

    await phones.register(guest, { app: 'mobile' }).expect(200);
    await mobiles
      .as(guest)
      .send('patch', '/me/preferences', { pushes: { INVITATION: false } })
      .expect(200);

    const { token, occasionId } = await puja();
    const rai = await add(token, occasionId, { email: guest.email });

    await sent(token, occasionId);
    await deliver(occasionId);

    expect(pushesTo(expo.sent, guest)).toEqual([]);
    expect(desk.emailsTo(guest.email)).toEqual([]);
    expect(await desk.howSent(rai.id)).toMatchObject({ invitedVia: 'APP' });
    expect((await invitationsOf(guest)).map(({ householdId }) => householdId)).toEqual([rai.id]);
  });
});
