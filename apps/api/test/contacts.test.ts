import { contactListSchema, contactSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { AccountMobiles } from './support/account-mobiles.js';
import { createAccount } from './support/accounts.js';
import { ContactDesk } from './support/contact-desk.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { occasionCodeHandler } from './support/handlers.js';
import { OccasionDoor } from './support/occasion-door.js';

/**
 * Phase A's A4 (ADR 0014, decision 1126): an account keeps the households it invites as its own
 * contacts, with its own tags. One account's contacts reach no other's, and they are in the
 * account's own copy of its data and go with it. Inviting from them is `contact-invitations`.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let occasionCodes: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => occasionCodes });
const mobiles = new AccountMobiles({ app: () => app, sms: () => sms });
const { as } = mobiles;
const { codeOf, addContact, startFunction, invite } = new ContactDesk(mobiles);

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  occasionCodes = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

beforeEach(() => {
  sms.reset();
});

afterAll(async () => {
  await app.close();
});

describe('an account’s contacts (A4)', () => {
  it('keeps, changes and removes its own contacts, with its own tags', async () => {
    const account = await createAccount(app);
    const added = await addContact(account, {
      name: 'Thapa family, Baneshwor',
      phone: '9841234567',
      tags: ['Mother’s side', 'mother’s side', 'Office'],
    });

    expect(added).toMatchObject({
      name: 'Thapa family, Baneshwor',
      invited: 4,
      phone: '+9779841234567',
      tags: ['Mother’s side', 'Office'],
    });

    const list = contactListSchema.parse((await as(account).get('/contacts').expect(200)).body);

    expect(list.contacts.map(({ id }) => id)).toEqual([added.id]);
    expect(list.tags).toEqual(['Mother’s side', 'Office']);

    const changed = contactSchema.parse(
      (
        await as(account)
          .send('patch', `/contacts/${added.id}`, {
            name: 'Thapa family',
            invited: 5,
            phone: '',
            country: 'NP',
            tags: [],
          })
          .expect(200)
      ).body,
    );

    expect(changed).toMatchObject({ name: 'Thapa family', invited: 5, phone: null, tags: [] });

    await as(account).send('delete', `/contacts/${added.id}`).expect(204);

    const gone = await as(account).get(`/contacts/${added.id}`).expect(404);

    expect(codeOf(gone.body)).toBe('CONTACT_NOT_FOUND');
  });

  it('keeps one account’s contacts from every other', async () => {
    const owner = await createAccount(app);
    const other = await createAccount(app);
    const theirs = await addContact(owner, { name: 'Karki family' });

    await as(other).get(`/contacts/${theirs.id}`).expect(404);
    await as(other)
      .send('patch', `/contacts/${theirs.id}`, {
        name: 'Taken',
        invited: 1,
        phone: '',
        country: 'NP',
        tags: [],
      })
      .expect(404);
    await as(other).send('delete', `/contacts/${theirs.id}`).expect(404);

    const list = contactListSchema.parse((await as(other).get('/contacts').expect(200)).body);

    expect(list.contacts).toEqual([]);
    await as(owner).get(`/contacts/${theirs.id}`).expect(200);
  });

  it('refuses a contact with no name, or a number Mela can’t text', async () => {
    const account = await createAccount(app);

    await as(account)
      .send('post', '/contacts', { name: '', invited: 2, phone: '', country: 'NP', tags: [] })
      .expect(422);
    await as(account)
      .send('post', '/contacts', {
        name: 'Rai family',
        invited: 2,
        phone: '014412345',
        country: 'NP',
        tags: [],
      })
      .expect(422);
  });

  it('is for a signed-in account only', async () => {
    await request(app.getHttpServer()).get('/v1/contacts').expect(401);
  });
});

describe('the account’s own data (A4)', () => {
  it('exports the address book, which goes with the account', async () => {
    const host = await mobiles.signIn(door.newMobile());
    const occasionId = await startFunction(host);
    const contact = await addContact(host, { name: 'Thapa family', tags: ['Office'] });

    await invite(host, occasionId, [contact.id]).expect(201);

    const exported = (await as(host).get('/account/data').expect(200)).body as {
      addressBook: { name: string; tags: string[] }[];
    };

    expect(exported.addressBook).toEqual([
      expect.objectContaining({ name: 'Thapa family', tags: ['Office'] }),
    ]);

    await prisma.user.delete({ where: { id: host.id } });

    expect(await prisma.contact.count({ where: { userId: host.id } })).toBe(0);
    expect(await prisma.household.count({ where: { occasionId, contactId: { not: null } } })).toBe(
      0,
    );
  });
});
