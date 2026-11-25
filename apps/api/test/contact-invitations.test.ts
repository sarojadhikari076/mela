import {
  contactDetailSchema,
  contactListSchema,
  householdSchema,
  INVITE_TOKEN_HEADER,
  invitedContactsSchema,
  keptContactsSchema,
  occasionSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountMobiles } from './support/account-mobiles.js';
import { createAccount } from './support/accounts.js';
import { ContactDesk } from './support/contact-desk.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { occasionCodeHandler } from './support/handlers.js';
import { OccasionDoor } from './support/occasion-door.js';

/**
 * Phase A's A4 (ADR 0014, decision 1126): a function's guest list and the caller's contacts. Picked
 * contacts are invited as households, each once; a household remembers the contact it came from
 * but keeps its own name, count and mobile; a co-host's contacts are never the host's; and a
 * contact's history lists its invitations while the account is on the function.
 */
let app: INestApplication<App>;
let sms: FakeSms;
let occasionCodes: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => occasionCodes });
const mobiles = new AccountMobiles({ app: () => app, sms: () => sms });
const { as } = mobiles;
const { codeOf, addContact, startFunction, guestsOf, invite } = new ContactDesk(mobiles);

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  occasionCodes = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

beforeEach(() => {
  sms.reset();
});

afterAll(async () => {
  await app.close();
});

describe('inviting from contacts (A4)', () => {
  it('invites picked contacts as households, once each, which keep their own copy', async () => {
    const host = await mobiles.signIn(door.newMobile());
    const occasionId = await startFunction(host);
    const thapa = await addContact(host, { name: 'Thapa family', invited: 4, phone: '9841234567' });
    const rai = await addContact(host, { name: 'Rai family', invited: 2 });

    const first = invitedContactsSchema.parse(
      (await invite(host, occasionId, [thapa.id, rai.id]).expect(201)).body,
    );

    expect(first).toEqual({ invited: 2, alreadyInvited: 0 });

    const again = invitedContactsSchema.parse(
      (await invite(host, occasionId, [thapa.id]).expect(201)).body,
    );

    expect(again).toEqual({ invited: 0, alreadyInvited: 1 });

    const { households } = await guestsOf(host, occasionId);

    expect(
      households.map(({ name, invited, phone, contactId }) => ({
        name,
        invited,
        phone,
        contactId,
      })),
    ).toEqual([
      { name: 'Thapa family', invited: 4, phone: '+9779841234567', contactId: thapa.id },
      { name: 'Rai family', invited: 2, phone: null, contactId: rai.id },
    ]);

    // A contact changed later rewrites no invitation.
    await as(host)
      .send('patch', `/contacts/${thapa.id}`, {
        name: 'Thapa family, Baneshwor',
        invited: 6,
        phone: '',
        country: 'NP',
        tags: [],
      })
      .expect(200);

    const after = await guestsOf(host, occasionId);

    expect(after.households[0]).toMatchObject({ name: 'Thapa family', invited: 4 });
  });

  it('invites only the account’s own contacts', async () => {
    const host = await mobiles.signIn(door.newMobile());
    const occasionId = await startFunction(host);
    const stranger = await createAccount(app);
    const theirs = await addContact(stranger, { name: 'Not yours' });

    const response = await invite(host, occasionId, [theirs.id]).expect(404);

    expect(codeOf(response.body)).toBe('CONTACT_NOT_FOUND');
    expect((await guestsOf(host, occasionId)).households).toEqual([]);
  });

  it('asks a family proof, which has no contacts, for an account', async () => {
    const mobile = door.newMobile();
    const proof = await door.prove(mobile);
    const occasionId = occasionSchema.parse(
      (await door.as(proof).send('post', '', { kind: 'PUJA', setting: 'UNDECIDED' }).expect(201))
        .body,
    ).id;

    const response = await door
      .as(proof)
      .send('post', `/${occasionId}/households/from-contacts`, {
        contactIds: ['0198c0de-0000-7000-8000-000000000000'],
      })
      .expect(403);

    expect(codeOf(response.body)).toBe('CONTACTS_NEED_AN_ACCOUNT');
  });
});

describe('a co-host’s contacts, and a function’s guests kept (A4)', () => {
  it('lets a co-host invite from their own contacts, which the host never reads', async () => {
    const host = await mobiles.signIn(door.newMobile());
    const occasionId = await startFunction(host);
    const cohostMobile = door.newMobile();

    await as(host)
      .send('post', `/occasions/${occasionId}/members`, {
        name: 'Ram Mama',
        phone: cohostMobile,
        country: 'NP',
        permissions: ['GUESTS'],
      })
      .expect(201);

    const cohost = await mobiles.signIn(cohostMobile);
    const mamaghar = await addContact(cohost, { name: 'Mamaghar', tags: ['Mother’s side'] });

    await invite(cohost, occasionId, [mamaghar.id]).expect(201);

    const { households } = await guestsOf(host, occasionId);

    expect(households.map(({ name }) => name)).toEqual(['Mamaghar']);
    await as(host).get(`/contacts/${mamaghar.id}`).expect(404);
    expect(
      contactListSchema.parse((await as(host).get('/contacts').expect(200)).body).contacts,
    ).toEqual([]);
  });

  it('keeps a function’s guests as contacts, once', async () => {
    const host = await mobiles.signIn(door.newMobile());
    const occasionId = await startFunction(host);

    for (const [name, invited, phone] of [
      ['Shrestha family', 5, '9851234567'],
      ['Gurung family', 3, ''],
    ] as const) {
      await as(host)
        .send('post', `/occasions/${occasionId}/households`, {
          name,
          invited,
          phone,
          country: 'NP',
        })
        .expect(201);
    }

    const kept = keptContactsSchema.parse(
      (
        await as(host)
          .send('post', `/occasions/${occasionId}/households/keep-as-contacts`)
          .expect(201)
      ).body,
    );

    expect(kept).toEqual({ kept: 2, alreadyKept: 0 });

    const again = keptContactsSchema.parse(
      (
        await as(host)
          .send('post', `/occasions/${occasionId}/households/keep-as-contacts`)
          .expect(201)
      ).body,
    );

    expect(again).toEqual({ kept: 0, alreadyKept: 2 });

    const { contacts } = contactListSchema.parse(
      (await as(host).get('/contacts').expect(200)).body,
    );

    expect(contacts.map(({ name, invited, phone }) => ({ name, invited, phone }))).toEqual([
      { name: 'Gurung family', invited: 3, phone: null },
      { name: 'Shrestha family', invited: 5, phone: '+9779851234567' },
    ]);

    const { households } = await guestsOf(host, occasionId);

    expect(households.every(({ contactId }) => contactId !== null)).toBe(true);
  });
});

describe('a contact’s history (A4)', () => {
  it('lists the functions a contact was invited to, with the answers, while the account is on them', async () => {
    const host = await mobiles.signIn(door.newMobile());
    const first = await startFunction(host);
    const second = await startFunction(host);
    const thapa = await addContact(host, { name: 'Thapa family', invited: 4 });

    await invite(host, first, [thapa.id]).expect(201);
    await invite(host, second, [thapa.id]).expect(201);

    // The household answers on its own link: three are coming to the first.
    const [household] = (await guestsOf(host, first)).households;
    const { id, link } = householdSchema.parse(household);

    await request(app.getHttpServer())
      .put(`/v1/household-invitations/${id}/rsvp`)
      .set(INVITE_TOKEN_HEADER, link.split('#')[1] ?? '')
      .send({ count: 3 })
      .expect(200);

    const detail = contactDetailSchema.parse(
      (await as(host).get(`/contacts/${thapa.id}`).expect(200)).body,
    );

    expect(detail.contact.name).toBe('Thapa family');
    expect(
      detail.invitations.map(({ occasionId, invited, coming }) => ({
        occasionId,
        invited,
        coming,
      })),
    ).toEqual(
      expect.arrayContaining([
        { occasionId: first, invited: 4, coming: 3 },
        { occasionId: second, invited: 4, coming: null },
      ]),
    );
    expect(detail.invitations).toHaveLength(2);
  });

  it('leaves out a function the account was taken off', async () => {
    const host = await mobiles.signIn(door.newMobile());
    const occasionId = await startFunction(host);
    const cohostMobile = door.newMobile();
    const member = await as(host)
      .send('post', `/occasions/${occasionId}/members`, {
        name: 'Ram Mama',
        phone: cohostMobile,
        country: 'NP',
        permissions: ['GUESTS'],
      })
      .expect(201);
    const cohost = await mobiles.signIn(cohostMobile);
    const contact = await addContact(cohost, { name: 'Mamaghar' });

    await invite(cohost, occasionId, [contact.id]).expect(201);
    expect(
      contactDetailSchema.parse((await as(cohost).get(`/contacts/${contact.id}`).expect(200)).body)
        .invitations,
    ).toHaveLength(1);

    await as(host)
      .send('delete', `/occasions/${occasionId}/members/${(member.body as { id: string }).id}`)
      .expect(204);

    expect(
      contactDetailSchema.parse((await as(cohost).get(`/contacts/${contact.id}`).expect(200)).body)
        .invitations,
    ).toEqual([]);
  });
});
