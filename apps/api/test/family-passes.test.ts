import { randomUUID } from 'node:crypto';

import {
  familyGuestsSchema,
  headcountSchema,
  householdInvitationSchema,
  householdSchema,
  manifestSchema,
  type BookingView,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { addMember, createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { FamilyDesk } from './support/family-desk.js';
import { familyCodeHandler } from './support/handlers.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * Household passes (doc 22, P2c; decisions 931 to 933): a confirmed booking's function becomes a
 * private, unlisted event with one staff-only ticket, and each household that says some are
 * coming gets a pass that admits up to the people it invites, shown on its own link. The door
 * scans it like any ticket, the manifest names no household, and the people let in reach the
 * family's headcount and the venue's.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let owner: Account;
let venue: Venue;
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
const { heldFor, prove, asFamily, invitation } = family;

/** Confirmed, as the advance arriving makes it (decision 702), written straight to the row. */
async function confirm(booking: BookingView) {
  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: 'CONFIRMED', heldUntil: null, confirmedAt: new Date() },
  });
}

async function hostedAndConfirmed() {
  const host = quotes.newMobile();
  const booking = await heldFor(host);
  const token = await prove(host);

  await confirm(booking);

  return { booking, token };
}

const invite = async (token: string, booking: BookingView, invited = 4) =>
  householdSchema.parse(
    (
      await asFamily(token)
        .send('post', `/bookings/${booking.id}/households`, {
          name: `Rana household ${randomUUID().slice(0, 4)}`,
          invited,
          phone: '',
          country: 'NP',
        })
        .expect(201)
    ).body,
  );

const answered = async (link: string, count: number) =>
  householdInvitationSchema.parse((await invitation(link).answer(count).expect(200)).body);

const functionOf = (booking: BookingView) =>
  prisma.functionEvent.findUniqueOrThrow({ where: { bookingId: booking.id } });

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  handler = familyCodeHandler(app, fakeEmails().sender, sms.sender);
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
});

beforeEach(() => {
  sms.reset();
});

afterAll(async () => {
  await app.close();
});

describe('a household’s pass', () => {
  it('is issued when it says some are coming to a confirmed booking, for all it invites', async () => {
    const { booking, token } = await hostedAndConfirmed();
    const rana = await invite(token, booking, 4);
    const shown = await answered(rana.link, 3);

    expect(shown.pass).toMatchObject({ admits: 4 });
    expect(shown.pass?.qrSvg).toContain('<svg');

    const order = await prisma.household.findUniqueOrThrow({ where: { id: rana.id } });
    const ticket = await prisma.issuedTicket.findFirstOrThrow({
      where: { orderId: order.passOrderId ?? '' },
    });

    expect(ticket.admits).toBe(4);
    expect(ticket.manualCode).toBe(shown.pass?.code);

    // Answering again neither makes a second pass nor changes the first.
    await answered(rana.link, 2);
    expect(await prisma.issuedTicket.count({ where: { eventId: ticket.eventId } })).toBe(1);
  });

  it('is not issued while the booking is only held, and is when the household opens its link once confirmed', async () => {
    const host = quotes.newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);
    const rana = await invite(token, booking);

    expect((await answered(rana.link, 2)).pass).toBeNull();
    expect(await prisma.functionEvent.count({ where: { bookingId: booking.id } })).toBe(0);

    // Confirmed by hand here, so with no `booking.changed` for the worker to follow (decision 935).
    await confirm(booking);

    expect((await invitation(rana.link).get().expect(200)).body).toMatchObject({
      pass: { admits: 4 },
    });

    const guests = familyGuestsSchema.parse(
      (await asFamily(token).get(`/bookings/${booking.id}/guests`).expect(200)).body,
    );

    expect(guests.households[0]?.hasPass).toBe(true);
  });

  it('is one valid pass when two opens of its link issue it at the same moment', async () => {
    const host = quotes.newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);
    const rana = await invite(token, booking);

    await answered(rana.link, 2);
    await confirm(booking);
    await Promise.all([1, 2].map(async () => invitation(rana.link).get().expect(200)));

    const made = await functionOf(booking);
    const household = await prisma.household.findUniqueOrThrow({ where: { id: rana.id } });
    const valid = await prisma.issuedTicket.findMany({
      where: { eventId: made.eventId, status: 'VALID' },
    });

    expect(valid).toHaveLength(1);
    expect(valid[0]?.orderId).toBe(household.passOrderId);
  });

  it('is revoked when the family removes the household', async () => {
    const { booking, token } = await hostedAndConfirmed();
    const rana = await invite(token, booking);

    await answered(rana.link, 2);
    await asFamily(token)
      .send('delete', `/bookings/${booking.id}/households/${rana.id}`)
      .expect(204);

    const household = await prisma.household.findUniqueOrThrow({ where: { id: rana.id } });
    const ticket = await prisma.issuedTicket.findFirstOrThrow({
      where: { orderId: household.passOrderId ?? '' },
    });

    expect(ticket.status).toBe('VOID');
  });

  it('follows who the household invites when the family changes it', async () => {
    const { booking, token } = await hostedAndConfirmed();
    const rana = await invite(token, booking, 4);

    await answered(rana.link, 2);
    await asFamily(token)
      .send('put', `/bookings/${booking.id}/households/${rana.id}`, {
        name: rana.name,
        invited: 6,
        phone: '',
        country: 'NP',
      })
      .expect(200);

    expect((await invitation(rana.link).get().expect(200)).body).toMatchObject({
      pass: { admits: 6 },
    });
  });
});

describe('the function’s event', () => {
  it('is unlisted, sells nothing, and its manifest names no household', async () => {
    const { booking, token } = await hostedAndConfirmed();
    const rana = await invite(token, booking);

    await answered(rana.link, 3);

    const made = await functionOf(booking);
    const event = await prisma.event.findUniqueOrThrow({ where: { id: made.eventId } });
    const ticketType = await prisma.ticketType.findUniqueOrThrow({
      where: { id: made.ticketTypeId },
    });

    expect(event).toMatchObject({ status: 'PUBLISHED', isListed: false });
    expect(ticketType.visibility).toBe('STAFF_ONLY');

    // Nobody can take a pass at checkout.
    const checkout = await family
      .http()
      .post('/v1/checkouts')
      .send({
        eventSlug: event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [{ ticketTypeId: made.ticketTypeId, quantity: 1, choiceIds: [] }],
      });

    expect(checkout.status).toBeGreaterThanOrEqual(400);

    const manifest = manifestSchema.parse(
      (
        await desk
          .read(`/v1/organizations/${venue.id}/events/${made.eventId}/checkin/manifest`)
          .expect(200)
      ).body,
    );

    expect(manifest.tickets).toHaveLength(1);
    expect(manifest.tickets[0]?.admits).toBe(4);
    expect(JSON.stringify(manifest)).not.toContain(rana.name);
  });
});

describe('arrivals', () => {
  it('count the people the door let in, on the family’s headcount and the venue’s', async () => {
    const { booking, token } = await hostedAndConfirmed();
    const rana = await invite(token, booking, 5);
    const pass = (await answered(rana.link, 4)).pass;
    const made = await functionOf(booking);
    const ticket = await prisma.issuedTicket.findFirstOrThrow({ where: { eventId: made.eventId } });

    await desk
      .send('post', `/v1/organizations/${venue.id}/events/${made.eventId}/checkin/scans`, {
        ticketId: ticket.id,
        clientId: randomUUID(),
        people: 4,
      })
      .expect(200);

    const venueSees = headcountSchema.parse(
      (await desk.read(desk.path(venue.id, `/bookings/${booking.id}/headcount`)).expect(200)).body,
    );
    const familySees = familyGuestsSchema.parse(
      (await asFamily(token).get(`/bookings/${booking.id}/guests`).expect(200)).body,
    ).headcount;

    expect(pass?.code).toBe(ticket.manualCode);
    expect(venueSees).toMatchObject({ coming: 4, arrived: 4 });
    expect(familySees.arrived).toBe(4);

    // A manager who works the bookings, not assigned the function's event, reads the same count.
    const manager = await createAccount(app);

    await addMember(app, venue.id, manager, 'event_manager');
    expect(
      (
        await desk
          .read(desk.path(venue.id, `/bookings/${booking.id}/headcount`), manager)
          .expect(200)
      ).body,
    ).toMatchObject({ arrived: 4 });
  });

  it('are none before the function has passes', async () => {
    const { booking } = await hostedAndConfirmed();

    expect(
      headcountSchema.parse(
        (await desk.read(desk.path(venue.id, `/bookings/${booking.id}/headcount`)).expect(200))
          .body,
      ).arrived,
    ).toBeNull();
  });
});
