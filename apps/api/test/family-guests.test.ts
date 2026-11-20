import {
  familyGuestsSchema,
  headcountSchema,
  householdSchema,
  householdInvitationSchema,
  type BookingView,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { FamilyDesk } from './support/family-desk.js';
import { familyCodeHandler } from './support/handlers.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * A family's guests (doc 22, P2b; decisions 926 to 929): households invited by their own link,
 * shared free or texted on the venue's plan; an answer is a count up to those invited, given with
 * no code until the guarantee deadline; the expected headcount is their sum. The host and a
 * delegate with GUESTS manage the list, every delegate sees the headcount, and the venue reads
 * counts and never a name or a number (rule 4).
 */
let app: INestApplication<App>;
let sms: FakeSms;
let owner: Account;
let otherOwner: Account;
let venue: Venue;
let otherVenue: Venue;
let handler: ReturnType<typeof familyCodeHandler>;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const family = new FamilyDesk({
  app: () => app,
  sms: () => sms,
  handler: () => handler,
  desk,
  venue: () => venue,
  owner: () => owner,
});
const { newMobile } = quotes;
const { heldFor, prove, asFamily, pageOf, trust, invitation, codeOf, e164 } = family;

const guestsOf = async (token: string, booking: BookingView) =>
  familyGuestsSchema.parse(
    (await asFamily(token).get(`/bookings/${booking.id}/guests`).expect(200)).body,
  );

const invite = (
  token: string,
  booking: BookingView,
  household: { name?: string; invited?: number; phone?: string } = {},
) =>
  asFamily(token).send('post', `/bookings/${booking.id}/households`, {
    name: 'Rana household',
    invited: 4,
    phone: '',
    country: 'NP',
    ...household,
  });

async function invited(token: string, booking: BookingView, household = {}) {
  return householdSchema.parse((await invite(token, booking, household).expect(201)).body);
}

/** A host who has proved their number, and their held booking. */
async function hosted() {
  const host = newMobile();
  const booking = await heldFor(host);

  return { host, booking, token: await prove(host) };
}

/** Noon on a day in the venue's clock (decision 693). */
function dayInNepal(day: string): Date {
  return new Date(`${day}T12:00:00+05:45`);
}

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  handler = familyCodeHandler(app, fakeEmails().sender, sms.sender);
  owner = await createAccount(app);
  otherOwner = await createAccount(app);
  venue = await desk.createVenue(owner);
  otherVenue = await desk.createVenue(otherOwner);
});

beforeEach(() => {
  sms.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await app.close();
});

describe('households', () => {
  it('are invited by the host, each with its own link, and add up to the headcount', async () => {
    const { booking, token } = await hosted();
    const rana = await invited(token, booking, { name: 'Rana household', invited: 4 });

    await invited(token, booking, { name: 'Thapa household', invited: 6, phone: newMobile() });

    expect(rana.link).toMatch(/\/ne\/i\/[\w-]+#[\w-]{16}$/);

    const { households, headcount } = await guestsOf(token, booking);

    expect(households.map(({ name }) => name)).toEqual(['Rana household', 'Thapa household']);
    expect(headcount).toMatchObject({
      households: 2,
      invited: 10,
      answered: 0,
      coming: 0,
      awaiting: 2,
      isOpen: true,
    });
    // The terms give three days (`venue-bookings.ts`), so answers close three days before.
    expect(headcount.guaranteeBy).not.toBeNull();
    expect((await pageOf(token, booking)).headcount).toEqual(headcount);
  });

  it('answer with a count up to those invited, which they can change, and nothing else', async () => {
    const { booking, token } = await hosted();
    const rana = await invited(token, booking, { invited: 4 });
    const theirs = invitation(rana.link);

    const opened = householdInvitationSchema.parse((await theirs.get().expect(200)).body);

    expect(opened).toMatchObject({
      householdName: 'Rana household',
      invited: 4,
      familyName: booking.familyName,
      rsvp: null,
      isOpen: true,
    });

    await theirs.answer(3).expect(200);
    expect((await guestsOf(token, booking)).headcount).toMatchObject({ coming: 3, answered: 1 });

    await theirs.answer(2).expect(200);
    expect((await guestsOf(token, booking)).headcount.coming).toBe(2);

    expect(codeOf((await theirs.answer(5).expect(422)).body)).toBe('RSVP_ABOVE_INVITED');
    await theirs.answer(0).expect(200);
    expect((await guestsOf(token, booking)).headcount).toMatchObject({ coming: 0, answered: 1 });
  });

  it('can’t be opened with another household’s key, or once removed', async () => {
    const { booking, token } = await hosted();
    const rana = await invited(token, booking);
    const thapa = await invited(token, booking, { name: 'Thapa household' });
    const forged = invitation(`${rana.link.split('#')[0] ?? ''}#${thapa.link.split('#')[1] ?? ''}`);

    expect(codeOf((await forged.get().expect(404)).body)).toBe('INVITATION_NOT_FOUND');
    await forged.answer(1).expect(404);

    await asFamily(token)
      .send('delete', `/bookings/${booking.id}/households/${rana.id}`)
      .expect(204);
    await invitation(rana.link).get().expect(404);
    expect((await guestsOf(token, booking)).households.map(({ id }) => id)).toEqual([thapa.id]);
  });

  it('close to answers after the guarantee deadline, as the plates do (decision 706)', async () => {
    const { booking, token } = await hosted();
    const rana = invitation((await invited(token, booking)).link);
    const { headcount } = await guestsOf(token, booking);
    const clock = app.get(Clock);

    vi.spyOn(clock, 'now').mockReturnValue(dayInNepal(headcount.guaranteeBy ?? ''));
    await rana.answer(2).expect(200);

    vi.spyOn(clock, 'now').mockReturnValue(
      new Date(dayInNepal(headcount.guaranteeBy ?? '').getTime() + 86_400_000),
    );
    expect(codeOf((await rana.answer(3).expect(409)).body)).toBe('RSVP_CLOSED');
    expect(householdInvitationSchema.parse((await rana.get().expect(200)).body)).toMatchObject({
      rsvp: 2,
      isOpen: false,
    });
    // Weeks on, the family's seven-day proof has ended too; the venue's count says the same.
    expect(
      headcountSchema.parse(
        (await desk.read(desk.path(venue.id, `/bookings/${booking.id}/headcount`)).expect(200))
          .body,
      ),
    ).toMatchObject({ coming: 2, isOpen: false });
  });

  it('can’t invite fewer people than already said they are coming', async () => {
    const { booking, token } = await hosted();
    const rana = await invited(token, booking, { invited: 5 });

    await invitation(rana.link).answer(4).expect(200);

    const lowered = await asFamily(token)
      .send('put', `/bookings/${booking.id}/households/${rana.id}`, {
        name: 'Rana household',
        invited: 3,
        phone: '',
        country: 'NP',
      })
      .expect(409);

    expect(codeOf(lowered.body)).toBe('INVITED_BELOW_ANSWER');
  });
});

describe('who may see and invite the guests', () => {
  it('is the host and a delegate with GUESTS; every delegate sees the headcount', async () => {
    const { booking, token } = await hosted();
    const aunt = newMobile();
    const son = newMobile();

    await invited(token, booking);
    await trust(token, booking, aunt, []);
    await trust(token, booking, son, ['GUESTS']);

    const auntToken = await prove(aunt);
    const sonToken = await prove(son);

    expect(
      codeOf((await asFamily(auntToken).get(`/bookings/${booking.id}/guests`).expect(403)).body),
    ).toBe('FAMILY_NOT_ALLOWED');
    await invite(auntToken, booking).expect(403);
    expect((await pageOf(auntToken, booking)).headcount.households).toBe(1);

    await invited(sonToken, booking, { name: 'Gurung household' });
    expect((await guestsOf(sonToken, booking)).households).toHaveLength(2);
  });

  it('is no other family: a household is reached only under its own booking', async () => {
    const ours = await hosted();
    const theirs = await hosted();
    const household = await invited(theirs.token, theirs.booking);

    await asFamily(ours.token).get(`/bookings/${theirs.booking.id}/guests`).expect(404);
    expect(
      codeOf(
        (
          await asFamily(ours.token)
            .send('delete', `/bookings/${ours.booking.id}/households/${household.id}`)
            .expect(404)
        ).body,
      ),
    ).toBe('HOUSEHOLD_NOT_FOUND');
  });
});

describe('the invitation by SMS', () => {
  it('goes once to a household’s number, as the venue’s text, on its plan', async () => {
    const { booking, token } = await hosted();
    const mobile = newMobile();
    const thapa = await invited(token, booking, { phone: mobile });
    const send = () =>
      asFamily(token).send('post', `/bookings/${booking.id}/households/${thapa.id}/text`);

    const texted = householdSchema.parse((await send().expect(200)).body);

    expect(texted.textedAt).not.toBeNull();
    expect(sms.sent.filter(({ to }) => to === e164(mobile))).toHaveLength(1);
    expect(sms.sent.at(-1)?.text).toContain(thapa.link.replace(/^https?:\/\//, ''));

    await send().expect(200);
    expect(sms.sent.filter(({ to }) => to === e164(mobile))).toHaveLength(1);

    const rows = await app.get(PrismaService).message.findMany({
      where: { bookingId: booking.id, purpose: 'INVITE' },
    });

    expect(rows).toHaveLength(1);
  });

  it('needs a number, and a venue staff have approved to text (decision 738)', async () => {
    const { booking, token } = await hosted();
    const unnumbered = await invited(token, booking);

    expect(
      codeOf(
        (
          await asFamily(token)
            .send('post', `/bookings/${booking.id}/households/${unnumbered.id}/text`)
            .expect(409)
        ).body,
      ),
    ).toBe('HOUSEHOLD_NO_PHONE');

    const unapproved = await desk.createVenue(owner, { approved: false });
    const host = newMobile();
    const quiet = await heldFor(host, unapproved);

    // The host proves their number through an approved venue's booking of theirs.
    await heldFor(host);

    const quietToken = await prove(host);
    const household = await invited(quietToken, quiet, { phone: newMobile() });

    expect(
      codeOf(
        (
          await asFamily(quietToken)
            .send('post', `/bookings/${quiet.id}/households/${household.id}/text`)
            .expect(503)
        ).body,
      ),
    ).toBe('SMS_UNAVAILABLE');
  });
});

describe('what the venue reads (rule 4)', () => {
  it('is the counts, and no household’s name or number anywhere on the booking', async () => {
    const { booking, token } = await hosted();
    const mobile = newMobile();
    const rana = await invited(token, booking, {
      name: 'Rana household',
      invited: 5,
      phone: mobile,
    });

    await invited(token, booking, { name: 'Thapa household', invited: 3 });
    await invitation(rana.link).answer(4).expect(200);

    const counts = headcountSchema.parse(
      (await desk.read(desk.path(venue.id, `/bookings/${booking.id}/headcount`)).expect(200)).body,
    );

    expect(counts).toMatchObject({ households: 2, invited: 8, coming: 4, awaiting: 1 });

    const venueSees = JSON.stringify([
      counts,
      await desk.bookingOf(booking.id),
      (await desk.read(desk.path(venue.id, `/bookings/${booking.id}/money`)).expect(200)).body,
      (await desk.read(desk.path(venue.id, '/bookings')).expect(200)).body,
      (await desk.read(`/v1/organizations/${venue.id}/audit-log`).expect(200)).body,
    ]);

    expect(venueSees).not.toContain('Rana household');
    expect(venueSees).not.toContain('Thapa household');
    expect(venueSees).not.toContain(mobile);
  });

  it('is its own bookings’ counts only', async () => {
    const { booking } = await hosted();

    await desk
      .read(desk.path(otherVenue.id, `/bookings/${booking.id}/headcount`), otherOwner)
      .expect(404);
  });
});
