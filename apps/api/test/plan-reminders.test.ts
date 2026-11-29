import { occasionMemberSchema, occasionSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { PlanReminders } from '../src/modules/occasions/application/plan-reminders.js';
import { OCCASION_CHANGED_TOPIC } from '../src/modules/occasions/index.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { occasionCodeHandler } from './support/handlers.js';
import { MelaPushDesk } from './support/mela-push-desk.js';
import { OccasionDoor } from './support/occasion-door.js';
import { pushesTo } from './support/push-desk.js';

/**
 * The plan's morning reminder (decision 1116): a member hears of their tasks on the day one falls
 * due and a week before it, counting what is due in the week; a task given to nobody is the host's.
 * Pushed to the accounts that proved the member's number, opening the function; never texted.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let handler: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => handler });
const desk = new MelaPushDesk(() => app);
const { newMobile, dayFromNow } = door;
const reminders = () => new PlanReminders(prisma, app.get(Clock));

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  handler = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

beforeEach(async () => {
  // Each test starts from what it writes itself.
  await desk.deliver();
});

afterAll(async () => {
  await app.close();
});

/** An account that proved this mobile, with Mela on a phone. */
async function phoneOf(mobile: string): Promise<Account> {
  const account = await createAccount(app);

  await prisma.buyerContact.create({
    data: { userId: account.id, kind: 'PHONE', value: `+977${mobile}`, provedAt: new Date() },
  });
  await desk.register(account).expect(200);

  return account;
}

async function puja(hostMobile: string) {
  const token = await door.prove(hostMobile);
  const occasion = occasionSchema.parse(
    (await door.as(token).send('post', '', { kind: 'PUJA', setting: 'UNDECIDED' }).expect(201))
      .body,
  );
  const task = (body: object) =>
    door.as(token).send('post', `/${occasion.id}/plan/tasks`, body).expect(201);

  return { token, occasion, task };
}

describe('the plan’s morning reminder (decision 1116)', () => {
  it('tells each member once a morning of the week’s tasks, the host the ones given to nobody', async () => {
    const hostMobile = newMobile();
    const cohostMobile = newMobile();
    const { token, occasion, task } = await puja(hostMobile);
    const cohost = occasionMemberSchema.parse(
      (
        await door
          .as(token)
          .send('post', `/${occasion.id}/members`, {
            name: 'Ram Mama',
            phone: cohostMobile,
            country: 'NP',
            permissions: [],
          })
          .expect(201)
      ).body,
    );

    await task({ title: 'Order the marigolds', dueOn: dayFromNow(7) });
    await task({ title: 'Book the pandit', dueOn: dayFromNow(3) });
    await task({ title: 'Collect the topi', dueOn: dayFromNow(0), assigneeId: cohost.id });

    const host = await phoneOf(hostMobile);
    const mama = await phoneOf(cohostMobile);

    // A run again the same morning pushes nobody twice.
    await reminders().writeDue();
    await reminders().writeDue();

    const sent = await desk.deliver();
    const [toHost, ...moreToHost] = pushesTo(sent, host);
    const [toMama] = pushesTo(sent, mama);

    expect(moreToHost).toEqual([]);
    expect(toHost).toMatchObject({
      title: 'Your function',
      body: '2 tasks are due in the next week. Open the plan to tick them off.',
      data: { path: `/occasion/${occasion.id}` },
    });
    expect(toMama?.body).toMatch(/^1 task is due/);
    expect(sms.sent.filter(({ to }) => to === `+977${cohostMobile}`)).toHaveLength(0);
  });

  it('tells nobody of a task done, of one between its two days, or on a function called off', async () => {
    const hostMobile = newMobile();
    const { token, occasion, task } = await puja(hostMobile);
    const done = await task({ title: 'Buy the samagri', dueOn: dayFromNow(0) });

    await door
      .as(token)
      .send('patch', `/${occasion.id}/plan/tasks/${(done.body as { id: string }).id}`, {
        isDone: true,
      })
      .expect(200);
    await task({ title: 'Book the pandit', dueOn: dayFromNow(3) });

    const host = await phoneOf(hostMobile);
    const other = await puja(newMobile());

    await other.task({ title: 'Invite the family', dueOn: dayFromNow(7) });
    await door.as(other.token).send('post', `/${other.occasion.id}/cancel`).expect(200);
    await reminders().writeDue();

    // Calling it off tells its event and passes (decision 1121); nothing else is written for it.
    expect(
      await prisma.outboxEvent.count({
        where: {
          topic: { not: OCCASION_CHANGED_TOPIC },
          payload: { path: ['occasionId'], equals: other.occasion.id },
        },
      }),
    ).toBe(0);
    expect(pushesTo(await desk.deliver(), host)).toEqual([]);
  });
});
