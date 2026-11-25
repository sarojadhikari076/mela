import {
  occasionMemberSchema,
  occasionPlanSchema,
  occasionSchema,
  planTaskSchema,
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
 * K1.5 (doc 24, decision 1110): a function starts with its kind's checklist, timed from its day
 * and moving with it; the family adds its own tasks and gives them to members; whoever a task is
 * given to ticks it off, and only `PLAN` changes the rest.
 */
let app: INestApplication<App>;
let sms: FakeSms;
let handler: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => handler });
const { codeOf, newMobile, dayFromNow } = door;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  handler = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

afterAll(async () => {
  await app.close();
});

async function start(token: string, body: object) {
  return occasionSchema.parse((await door.as(token).send('post', '', body).expect(201)).body);
}

const planOf = async (token: string, occasionId: string) =>
  occasionPlanSchema.parse((await door.as(token).get(`/${occasionId}/plan`).expect(200)).body)
    .tasks;

describe('the plan (K1.5)', () => {
  it('starts with the kind’s checklist, timed from the day, and moves with it', async () => {
    const token = await door.prove();
    const puja = await start(token, {
      kind: 'PUJA',
      date: dayFromNow(60),
      setting: 'HOME',
      place: { localLevelId: 316, ward: null },
    });
    const tasks = await planOf(token, puja.id);

    expect(tasks.map(({ key, due }) => [key, due])).toEqual([
      ['BOOK_PANDIT', dayFromNow(30)],
      ['INVITE_GUESTS', dayFromNow(46)],
      ['BOOK_CATERING', dayFromNow(46)],
      ['BUY_PUJA_ITEMS', dayFromNow(53)],
    ]);

    await door
      .as(token)
      .send('patch', `/${puja.id}`, { date: dayFromNow(90) })
      .expect(200);

    expect((await planOf(token, puja.id)).map(({ due }) => due)).toEqual([
      dayFromNow(60),
      dayFromNow(76),
      dayFromNow(76),
      dayFromNow(83),
    ]);
  });

  it('keeps a template task with no day undated, and suggests only what is missing', async () => {
    const token = await door.prove();
    const pasni = await start(token, { kind: 'PASNI', setting: 'UNDECIDED' });
    const [first] = await planOf(token, pasni.id);

    expect(first?.due).toBeNull();
    expect(first?.daysBefore).toBeGreaterThan(0);

    await door
      .as(token)
      .send('delete', `/${pasni.id}/plan/tasks/${first?.id ?? ''}`)
      .expect(204);

    const suggested = occasionPlanSchema.parse(
      (await door.as(token).send('post', `/${pasni.id}/plan/suggested`).expect(200)).body,
    ).tasks;

    expect(suggested.map(({ key }) => key)).toContain(first?.key);
    expect(new Set(suggested.map(({ key }) => key)).size).toBe(suggested.length);
  });
});

describe('who ticks a task off (K1.5)', () => {
  it('lets the member a task is given to tick it off, and nothing more', async () => {
    const token = await door.prove();
    const wedding = await start(token, {
      kind: 'WEDDING',
      date: dayFromNow(200),
      setting: 'VENUE',
    });
    const mobile = newMobile();
    const mama = occasionMemberSchema.parse(
      (
        await door
          .as(token)
          .send('post', `/${wedding.id}/members`, {
            name: 'Ram Mama',
            phone: mobile,
            country: 'NP',
            permissions: [],
          })
          .expect(201)
      ).body,
    );
    const task = planTaskSchema.parse(
      (
        await door
          .as(token)
          .send('post', `/${wedding.id}/plan/tasks`, {
            title: 'Collect the dhaka topi from Bhaktapur',
            dueOn: dayFromNow(100),
            assigneeId: mama.id,
          })
          .expect(201)
      ).body,
    );

    expect(task.assignee).toEqual({ id: mama.id, name: 'Ram Mama', role: 'COHOST' });

    const cohost = await door.prove(mobile);
    const tasks = await planOf(cohost, wedding.id);
    const theirs = `/${wedding.id}/plan/tasks/${task.id}`;
    const notTheirs = `/${wedding.id}/plan/tasks/${tasks.find(({ key }) => key === 'FIX_DAY')?.id ?? ''}`;

    const ticked = planTaskSchema.parse(
      (await door.as(cohost).send('patch', theirs, { isDone: true }).expect(200)).body,
    );

    expect(ticked.doneAt).not.toBeNull();

    const renaming = await door.as(cohost).send('patch', theirs, { title: 'Mine' });
    const someoneElses = await door.as(cohost).send('patch', notTheirs, { isDone: true });

    expect([renaming.status, codeOf(renaming.body)]).toEqual([403, 'OCCASION_NOT_ALLOWED']);
    expect([someoneElses.status, codeOf(someoneElses.body)]).toEqual([403, 'OCCASION_NOT_ALLOWED']);

    // Done tasks go last; removing the co-host gives their tasks back to nobody.
    expect((await planOf(token, wedding.id)).at(-1)?.id).toBe(task.id);
    await door.as(token).send('delete', `/${wedding.id}/members/${mama.id}`).expect(204);
    expect((await planOf(token, wedding.id)).find(({ id }) => id === task.id)?.assignee).toBeNull();
  });

  it('refuses an assignee from another function', async () => {
    const token = await door.prove();
    const own = await start(token, { kind: 'BIRTHDAY', setting: 'UNDECIDED' });
    const other = await start(await door.prove(), { kind: 'BIRTHDAY', setting: 'UNDECIDED' });
    const stranger = await door
      .as(token)
      .send('post', `/${own.id}/plan/tasks`, { title: 'Cake', assigneeId: other.id });

    expect([stranger.status, codeOf(stranger.body)]).toEqual([422, 'ASSIGNEE_NOT_FOUND']);
  });
});
