import {
  contactListSchema,
  contactSchema,
  importedContactsSchema,
  MAX_CONTACTS,
  type ImportContacts,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { AccountMobiles } from './support/account-mobiles.js';
import { DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { ContactDesk } from './support/contact-desk.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { occasionCodeHandler } from './support/handlers.js';
import { OccasionDoor } from './support/occasion-door.js';

/**
 * ADR 0015's contacts: each keeps a mobile and an address, and Mela imports the ones a person
 * picks from their phone's address book, each once, without refusing the rest for a number it
 * can't read. One account's import never reads or touches another's contacts.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let occasionCodes: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => occasionCodes });
const mobiles = new AccountMobiles({ app: () => app, sms: () => sms });
const { as } = mobiles;
const { codeOf, addContact } = new ContactDesk(mobiles);

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  occasionCodes = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

afterAll(async () => {
  await app.close();
});

const account = () => mobiles.signIn(door.newMobile());

const importAs = (who: Account, body: ImportContacts) =>
  as(who).send('post', '/contacts/import', body);

/** Imports as `who`, and what the API says it did. */
const importContacts = async (who: Account, body: ImportContacts) =>
  importedContactsSchema.parse((await importAs(who, body).expect(201)).body);

const contactsOf = async (who: Account) =>
  contactListSchema.parse((await as(who).get('/contacts').expect(200)).body).contacts;

describe('a contact’s address (ADR 0015)', () => {
  it('is kept in lower case, changed and cleared like its mobile', async () => {
    const who = await account();
    const added = contactSchema.parse(
      (
        await as(who)
          .send('post', '/contacts', {
            name: 'Rai family',
            invited: 3,
            phone: '',
            country: 'NP',
            email: '  Rai.Family@Example.com ',
            tags: [],
          })
          .expect(201)
      ).body,
    );

    expect(added).toMatchObject({ phone: null, email: 'rai.family@example.com' });

    const cleared = contactSchema.parse(
      (
        await as(who)
          .send('patch', `/contacts/${added.id}`, {
            name: 'Rai family',
            invited: 3,
            phone: '9841234567',
            country: 'NP',
            email: '',
            tags: [],
          })
          .expect(200)
      ).body,
    );

    expect(cleared).toMatchObject({ phone: '+9779841234567', email: null });
  });

  it('refuses one that isn’t an address', async () => {
    const who = await account();

    await as(who)
      .send('post', '/contacts', {
        name: 'Rai family',
        invited: 3,
        phone: '',
        country: 'NP',
        email: 'not an address',
        tags: [],
      })
      .expect(422);
  });

  it('is in the account’s own copy of its data', async () => {
    const who = await account();

    await as(who)
      .send('post', '/contacts', {
        name: 'Rai family',
        invited: 3,
        phone: '',
        country: 'NP',
        email: 'rai@example.com',
        tags: [],
      })
      .expect(201);

    const exported = (await as(who).get('/account/data').expect(200)).body as {
      addressBook: { name: string; email: string | null }[];
    };

    expect(exported.addressBook).toEqual([
      expect.objectContaining({ name: 'Rai family', email: 'rai@example.com' }),
    ]);
  });
});

describe('contacts imported from a phone (ADR 0015)', () => {
  it('adds each picked person once, reading mobiles as checkout does and addresses in lower case', async () => {
    const who = await account();
    const imported = await importContacts(who, {
      country: 'NP',
      tag: '',
      contacts: [
        { name: 'Thapa family', phone: '984-123 4567', email: '' },
        { name: 'Thapa (work)', phone: '+977 9841234567', email: 'THAPA@example.com' },
        { name: 'Gurung didi', phone: '', email: 'Gurung@Example.com' },
        { name: 'Landline uncle', phone: '014412345', email: '' },
        { name: 'Sanu', phone: '', email: '' },
      ],
    });

    expect(imported).toEqual({ added: 4, alreadyKept: 1 });

    const kept = await contactsOf(who);

    expect(
      kept.map(({ name, invited, phone, email, tags }) => ({ name, invited, phone, email, tags })),
    ).toEqual([
      { name: 'Gurung didi', invited: 1, phone: null, email: 'gurung@example.com', tags: [] },
      // A number Mela can't read is dropped, and the person is kept by name.
      { name: 'Landline uncle', invited: 1, phone: null, email: null, tags: [] },
      { name: 'Sanu', invited: 1, phone: null, email: null, tags: [] },
      { name: 'Thapa family', invited: 1, phone: '+9779841234567', email: null, tags: [] },
    ]);
  });

  it('leaves one the account keeps by its mobile or address as it is, and tags the rest', async () => {
    const who = await account();
    const thapa = await addContact(who, {
      name: 'Thapa family, Baneshwor',
      invited: 5,
      phone: '9841234567',
      tags: ['Office'],
    });

    const imported = await importContacts(who, {
      country: 'NP',
      tag: 'office',
      contacts: [
        { name: 'Ram Thapa', phone: '9841234567', email: 'ram@example.com' },
        { name: 'Rai family', phone: '9851234567', email: '' },
      ],
    });

    expect(imported).toEqual({ added: 1, alreadyKept: 1 });

    const kept = await contactsOf(who);

    expect(kept.find(({ id }) => id === thapa.id)).toMatchObject({
      name: 'Thapa family, Baneshwor',
      invited: 5,
      email: null,
    });
    // The account's own spelling of a tag it already uses.
    expect(kept.find(({ name }) => name === 'Rai family')?.tags).toEqual(['Office']);

    const again = await importContacts(who, {
      country: 'NP',
      tag: '',
      contacts: [{ name: 'Rai', phone: '+9779851234567', email: '' }],
    });

    expect(again).toEqual({ added: 0, alreadyKept: 1 });
  });

  it('reads and writes only the account’s own contacts', async () => {
    const owner = await account();
    const other = await account();

    await addContact(owner, { name: 'Thapa family', phone: '9841234567' });

    const imported = await importContacts(other, {
      country: 'NP',
      tag: '',
      contacts: [{ name: 'Thapa', phone: '9841234567', email: '' }],
    });

    expect(imported).toEqual({ added: 1, alreadyKept: 0 });
    expect((await contactsOf(owner)).map(({ name }) => name)).toEqual(['Thapa family']);
    expect((await contactsOf(other)).map(({ name }) => name)).toEqual(['Thapa']);
  });

  it('keeps to the book’s limit, adding none past it', async () => {
    const who = await account();

    await prisma.contact.createMany({
      data: Array.from({ length: MAX_CONTACTS - 1 }, (_, index) => ({
        userId: who.id,
        name: `Household ${String(index)}`,
        invited: 1,
      })),
    });

    const response = await importAs(who, {
      country: 'NP',
      tag: '',
      contacts: [
        { name: 'One more', phone: '', email: 'one@example.com' },
        { name: 'Two more', phone: '', email: 'two@example.com' },
      ],
    }).expect(422);

    expect(codeOf(response.body)).toBe('CONTACT_LIMIT');
    expect(await prisma.contact.count({ where: { userId: who.id } })).toBe(MAX_CONTACTS - 1);
  });

  it('is for a signed-in account only', async () => {
    await request(app.getHttpServer())
      .post('/v1/contacts/import')
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ country: 'NP', tag: '', contacts: [{ name: 'Sanu', phone: '', email: '' }] })
      .expect(401);
  });
});
