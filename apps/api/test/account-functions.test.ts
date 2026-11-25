import {
  FAMILY_TOKEN_HEADER,
  familyBookingListSchema,
  familyBookingSchema,
  occasionListSchema,
  occasionSchema,
  problemSchema,
  type BookingView,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { AccountMobiles } from './support/account-mobiles.js';
import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { FamilyDesk } from './support/family-desk.js';
import { familyCodeHandler, occasionCodeHandler } from './support/handlers.js';
import { OccasionDoor } from './support/occasion-door.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';

/**
 * Phase A's A2 (ADR 0014, decision 1124): a Mela account reaches a family's functions through the
 * mobiles it has proved, with its session and no family proof, on `/v1/occasions` and on the
 * palace family pack's routes alike. Members stay keyed by mobile, so whoever proves a number,
 * by a family's code or an account's, is the same member of the same function.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let owner: Account;
let venue: Venue;
const emails = fakeEmails();
let occasionCodes: ReturnType<typeof occasionCodeHandler>;
let familyCodes: ReturnType<typeof familyCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => occasionCodes });
const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const family = new FamilyDesk({
  app: () => app,
  sms: () => sms,
  handler: () => familyCodes,
  desk,
  venue: () => venue,
  owner: () => owner,
});
const mobiles = new AccountMobiles({ app: () => app, sms: () => sms });

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  occasionCodes = occasionCodeHandler(app, emails.sender, sms.sender);
  familyCodes = familyCodeHandler(app, emails.sender, sms.sender);
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
});

beforeEach(() => {
  sms.reset();
});

afterAll(async () => {
  await app.close();
});

const { signIn: signInByMobile, prove: proveOn, as: asAccount } = mobiles;

const codeOf = (body: unknown) => problemSchema.parse(body).code;

async function startByProof(mobile: string): Promise<string> {
  const response = await door
    .as(await door.prove(mobile))
    .send('post', '', { kind: 'PUJA', setting: 'UNDECIDED' })
    .expect(201);

  return occasionSchema.parse(response.body).id;
}

describe('a function on the account (A2)', () => {
  it('lets an account signed in by its mobile plan the functions that mobile hosts', async () => {
    const mobile = door.newMobile();
    const occasionId = await startByProof(mobile);
    const account = await signInByMobile(mobile);

    const list = occasionListSchema.parse(
      (await asAccount(account).get('/occasions').expect(200)).body,
    );

    expect(list.occasions.map(({ id }) => id)).toContain(occasionId);

    const opened = occasionSchema.parse(
      (await asAccount(account).get(`/occasions/${occasionId}`).expect(200)).body,
    );

    expect(opened.access.role).toBe('HOST');

    await asAccount(account)
      .send('patch', `/occasions/${occasionId}`, { title: 'Satyanarayan puja' })
      .expect(200);
  });

  it('starts a function from the account, which the same mobile’s family proof reaches', async () => {
    const mobile = door.newMobile();
    const account = await signInByMobile(mobile);

    const started = occasionSchema.parse(
      (
        await asAccount(account)
          .send('post', '/occasions', { kind: 'BRATABANDHA', setting: 'UNDECIDED' })
          .expect(201)
      ).body,
    );

    // A Mela build in the field, still on the family proof, opens the same function as its host.
    const opened = occasionSchema.parse(
      (
        await door
          .as(await door.prove(mobile))
          .get(`/${started.id}`)
          .expect(200)
      ).body,
    );

    expect(opened.access.role).toBe('HOST');
  });

  it('gives an account with no mobile nothing, and asks it for one to start a function', async () => {
    const theirs = await startByProof(door.newMobile());
    const account = await createAccount(app);

    const list = occasionListSchema.parse(
      (await asAccount(account).get('/occasions').expect(200)).body,
    );

    expect(list.occasions).toEqual([]);

    const start = await asAccount(account)
      .send('post', '/occasions', { kind: 'PUJA', setting: 'UNDECIDED' })
      .expect(409);

    expect(codeOf(start.body)).toBe('ACCOUNT_MOBILE_NEEDED');

    const other = await asAccount(account).get(`/occasions/${theirs}`).expect(404);

    expect(codeOf(other.body)).toBe('OCCASION_NOT_FOUND');
  });

  it('opens a function to an address’s account once it proves the host’s mobile', async () => {
    const mobile = door.newMobile();
    const occasionId = await startByProof(mobile);
    const account = await createAccount(app);

    await asAccount(account).get(`/occasions/${occasionId}`).expect(404);
    await proveOn(account, mobile);
    await asAccount(account).get(`/occasions/${occasionId}`).expect(200);
  });

  it('lets a co-host added by number in once they sign in by it, with only what they were given', async () => {
    const host = door.newMobile();
    const hostProof = await door.prove(host);
    const occasionId = occasionSchema.parse(
      (await door.as(hostProof).send('post', '', { kind: 'PUJA', setting: 'UNDECIDED' })).body,
    ).id;
    const cohost = door.newMobile();

    await door
      .as(hostProof)
      .send('post', `/${occasionId}/members`, {
        name: 'Ram Mama',
        phone: cohost,
        country: 'NP',
        permissions: ['GUESTS'],
      })
      .expect(201);

    const account = await signInByMobile(cohost);
    const opened = occasionSchema.parse(
      (await asAccount(account).get(`/occasions/${occasionId}`).expect(200)).body,
    );

    expect(opened.access).toMatchObject({ role: 'COHOST', permissions: ['GUESTS'] });

    const members = await asAccount(account).get(`/occasions/${occasionId}/members`).expect(403);

    expect(codeOf(members.body)).toBe('OCCASION_NOT_ALLOWED');
  });

  it('keeps a family proof first: a bad one is refused even beside a good session', async () => {
    const mobile = door.newMobile();
    const occasionId = await startByProof(mobile);
    const account = await signInByMobile(mobile);

    await asAccount(account)
      .get(`/occasions/${occasionId}`)
      .set(FAMILY_TOKEN_HEADER, '1999999999.9779840000000.0.forged')
      .expect(401);
  });
});

describe('the palace family pack on the account (A2)', () => {
  const heldWithFamily = (mobile: string): Promise<BookingView> => family.heldFor(mobile);

  it('lists and opens a palace booking’s family page by the account’s mobile', async () => {
    const mobile = door.newMobile();
    const booking = await heldWithFamily(mobile);
    const account = await signInByMobile(mobile);

    const list = familyBookingListSchema.parse(
      (await asAccount(account).get('/family/bookings').expect(200)).body,
    );

    expect(list.bookings.map(({ id }) => id)).toEqual([booking.id]);

    const page = familyBookingSchema.parse(
      (await asAccount(account).get(`/family/bookings/${booking.id}`).expect(200)).body,
    );

    expect(page.id).toBe(booking.id);
  });

  it('opens the sagun book to a mobile account just signed in, as to a code typed today', async () => {
    const mobile = door.newMobile();
    const booking = await heldWithFamily(mobile);
    const account = await signInByMobile(mobile);

    await asAccount(account).get(`/family/bookings/${booking.id}/gifts`).expect(200);
  });

  it('keeps the sagun book from an address’s account whose mobile was proved long ago', async () => {
    const mobile = door.newMobile();
    const booking = await heldWithFamily(mobile);
    const account = await createAccount(app);

    await proveOn(account, mobile);
    await prisma.buyerContact.updateMany({
      where: { userId: account.id },
      data: { provedAt: new Date(Date.now() - 3 * 86_400_000) },
    });

    await asAccount(account).get(`/family/bookings/${booking.id}`).expect(200);

    const gifts = await asAccount(account).get(`/family/bookings/${booking.id}/gifts`).expect(401);

    expect(codeOf(gifts.body)).toBe('FAMILY_PROOF_NOT_FRESH');
  });

  it('tells an account that isn’t on the booking that it isn’t there', async () => {
    const booking = await heldWithFamily(door.newMobile());
    const account = await signInByMobile(door.newMobile());

    await asAccount(account).get(`/family/bookings/${booking.id}`).expect(404);

    const list = familyBookingListSchema.parse(
      (await asAccount(account).get('/family/bookings').expect(200)).body,
    );

    expect(list.bookings).toEqual([]);
  });
});
