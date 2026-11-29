import { problemSchema, publicInvitationSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { occasionCodeHandler } from './support/handlers.js';
import { anAddress, InvitationDesk } from './support/invitation-desk.js';
import { OccasionDoor } from './support/occasion-door.js';

/**
 * A function's public invitation (ADR 0015), shared to any chat, group or post by its code: made
 * once by whoever invites the guests, it shows the function's name, kind, day, setting and place
 * and whether it is still to come, and never its guests, people or money.
 */
let app: INestApplication<App>;
let sms: FakeSms;
let occasionCodes: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => occasionCodes });
const { puja, add, coHost, inviteLink } = new InvitationDesk({ app: () => app, door });
const { codeOf, newMobile, dayFromNow } = door;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  occasionCodes = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

afterAll(async () => {
  await app.close();
});

/** What anyone with the code reads, signed in or not. */
const publicRead = (code: string) => door.http().get(`/v1/invites/${encodeURIComponent(code)}`);

describe('a function’s public invitation (ADR 0015)', () => {
  it('is made once, by whoever invites the guests', async () => {
    const { token, occasionId } = await puja();
    const link = await inviteLink(token, occasionId);

    expect(link.code).toMatch(/^[\w-]{11}$/);
    expect(link.url).toMatch(new RegExp(`/invite/${link.code}$`));

    const withGuests = await coHost(token, occasionId, ['GUESTS']);
    const withPlan = await coHost(token, occasionId, ['PLAN']);

    expect(await inviteLink(withGuests, occasionId)).toEqual(link);

    const refused = await door.as(withPlan).send('post', `/${occasionId}/invite-link`);

    expect([refused.status, codeOf(refused.body)]).toEqual([403, 'OCCASION_NOT_ALLOWED']);
    await door
      .as(await door.prove())
      .send('post', `/${occasionId}/invite-link`)
      .expect(404);
  });

  it('shows the function’s name, kind, day, setting and place, and nothing else', async () => {
    const hostMobile = newMobile();
    const guestMobile = newMobile();
    const address = anAddress();
    const { token, occasionId, localLevelId } = await puja(hostMobile);

    await add(token, occasionId, { name: 'Rai family', phone: guestMobile, email: address });
    await coHost(token, occasionId, ['GUESTS']);

    const { code } = await inviteLink(token, occasionId);
    const body = (await publicRead(code).expect(200)).body as { function: object };

    // The whole of what anyone with the code reads: no guest, person, plan or money rides along.
    expect(Object.keys(body).toSorted()).toEqual(['function', 'status']);
    expect(Object.keys(body.function).toSorted()).toEqual([
      'date',
      'kind',
      'name',
      'place',
      'setting',
      'venueName',
    ]);
    expect(publicInvitationSchema.parse(body)).toEqual({
      function: {
        name: 'Satyanarayan puja',
        kind: 'PUJA',
        date: dayFromNow(20),
        setting: 'HOME',
        place: { localLevelId, ward: 4 },
        venueName: null,
      },
      status: 'PLANNING',
    });

    const read = JSON.stringify(body);

    for (const secret of [hostMobile, guestMobile, address, 'Rai family', 'Ram Mama']) {
      expect(read).not.toContain(secret);
    }
  });

  it('is a 404 for a code that isn’t one, and says a function called off is cancelled', async () => {
    for (const code of ['short', 'nobody-has1', 'x'.repeat(12), 'not a code!']) {
      const response = await publicRead(code).expect(404);

      expect(problemSchema.parse(response.body).code).toBe('INVITATION_NOT_FOUND');
    }

    const { token, occasionId } = await puja();
    const { code } = await inviteLink(token, occasionId);

    await door.as(token).send('post', `/${occasionId}/cancel`).expect(200);

    expect(publicInvitationSchema.parse((await publicRead(code).expect(200)).body).status).toBe(
      'CANCELLED',
    );

    const refused = await door.as(token).send('post', `/${occasionId}/invite-link`);

    expect([refused.status, codeOf(refused.body)]).toEqual([409, 'OCCASION_NOT_PLANNING']);
  });
});
