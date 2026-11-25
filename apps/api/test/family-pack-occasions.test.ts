import { randomUUID } from 'node:crypto';

import {
  FAMILY_TOKEN_HEADER,
  familyBookingListSchema,
  familyBookingSchema,
  occasionListSchema,
  type BookingView,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { OccasionPrismaService } from '#core/occasion-scope/occasion-prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { OccasionReach } from '../src/modules/occasions/index.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { FamilyDesk } from './support/family-desk.js';
import { familyCodeHandler } from './support/handlers.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * K1.3's second step (ADR 0013, decision 1118): the family pack is opened by its function's live
 * members, the rows the database keeps as the booking's number and the host's delegates (1112),
 * so the family page and `/v1/occasions` answer who a number is from one place. What the family
 * page always did, it still does: a cancelled function opens, a lapsed hold doesn't.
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
const { newMobile } = quotes;
const { heldFor, prove, asFamily, trust, e164 } = family;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  handler = familyCodeHandler(app, fakeEmails().sender, sms.sender);
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
});

afterAll(async () => {
  await app.close();
});

/** Who a proof is on the family page of a booking, or the status it was refused with. */
async function accessOn(token: string, booking: BookingView) {
  const response = await asFamily(token).get(`/bookings/${booking.id}`);

  return response.status === 200
    ? familyBookingSchema.parse(response.body).access
    : response.status;
}

const asOccasions = (token: string) => ({
  get: (path: string) => family.http().get(`/v1/occasions${path}`).set(FAMILY_TOKEN_HEADER, token),
});

const listed = async (token: string) =>
  familyBookingListSchema
    .parse((await asFamily(token).get('/bookings').expect(200)).body)
    .bookings.map(({ id }) => id);

/** A booking held for a host, who trusts one delegate with `permissions`; both proved. */
async function withDelegate(permissions: string[]) {
  const host = newMobile();
  const delegate = newMobile();
  const booking = await heldFor(host);
  const hostToken = await prove(host);

  await trust(hostToken, booking, delegate, permissions);

  return { host, delegate, booking, hostToken, delegateToken: await prove(delegate) };
}

describe('the family pack opened by its function’s members (decision 1118)', () => {
  it('reads who a number is from the function’s live members, not the booking’s number', async () => {
    const { booking, hostToken, delegateToken } = await withDelegate(['GUESTS']);

    expect(await accessOn(hostToken, booking)).toEqual({
      role: 'HOST',
      name: null,
      permissions: ['MONEY', 'GUESTS', 'GIFT_TABLE', 'GIFTS'],
    });
    expect(await accessOn(delegateToken, booking)).toEqual({
      role: 'DELEGATE',
      name: 'Ram Mama',
      permissions: ['GUESTS'],
    });

    // The host's row taken off the function, the booking's number untouched: the page refuses.
    await prisma.occasionMember.updateMany({
      where: { occasionId: booking.id, role: 'HOST' },
      data: { removedAt: new Date() },
    });
    expect(await accessOn(hostToken, booking)).toBe(404);
    expect(await listed(hostToken)).not.toContain(booking.id);
  });

  it('keeps a delegate the venue moved the number onto and back, as the family page did', async () => {
    const { host, delegate, booking, delegateToken } = await withDelegate(['GIFT_TABLE']);

    await prisma.booking.update({
      where: { id: booking.id },
      data: { familyPhone: e164(delegate) },
    });
    expect(await accessOn(delegateToken, booking)).toMatchObject({ role: 'HOST' });

    await prisma.booking.update({ where: { id: booking.id }, data: { familyPhone: e164(host) } });
    expect(await accessOn(delegateToken, booking)).toEqual({
      role: 'DELEGATE',
      name: 'Ram Mama',
      permissions: ['GIFT_TABLE'],
    });
  });

  it('opens a cancelled function, and hides one whose hold lapsed back to an enquiry', async () => {
    const { booking, hostToken, delegateToken } = await withDelegate([]);
    const cancelledHost = newMobile();
    const cancelled = await heldFor(cancelledHost);

    await desk.send('post', desk.path(venue.id, `/bookings/${booking.id}/release`)).expect(200);
    expect(await accessOn(hostToken, booking)).toBe(404);
    expect(await accessOn(delegateToken, booking)).toBe(404);
    expect(await listed(delegateToken)).not.toContain(booking.id);

    await desk
      .send('post', desk.path(venue.id, `/bookings/${cancelled.id}/cancel`), { reason: 'Moved' })
      .expect(200);
    expect(await accessOn(await prove(cancelledHost), cancelled)).toMatchObject({ role: 'HOST' });
  });

  it('hides a lapsed hold’s function on `/v1/occasions` too, and shows it again once re-held', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);
    const functions = async () =>
      occasionListSchema
        .parse((await asOccasions(token).get('').expect(200)).body)
        .occasions.map(({ id }) => id);

    const { id: hostId } = await prisma.occasionMember.findFirstOrThrow({
      where: { occasionId: booking.id, role: 'HOST' },
    });
    // The plan's morning push (decision 1116) reaches only a function its member may open.
    const toldOf = () => new OccasionReach(prisma, app.get(Clock)).member(booking.id, hostId);

    await desk.send('post', desk.path(venue.id, `/bookings/${booking.id}/release`)).expect(200);
    expect(await functions()).not.toContain(booking.id);
    await asOccasions(token).get(`/${booking.id}`).expect(404);
    expect(await toldOf()).toBeNull();

    await desk
      .hold(venue.id, booking.id, {
        hallId: venue.hallA,
        shiftId: venue.evening,
        date: desk.freshDate(),
      })
      .expect(200);
    expect(await functions()).toContain(booking.id);
    await asOccasions(token).get(`/${booking.id}`).expect(200);
    expect(await toldOf()).toMatchObject({ phone: e164(host) });
  });

  it('lists every booking a number is on, as host or as delegate', async () => {
    const { booking, delegate, delegateToken } = await withDelegate([]);
    const own = await heldFor(delegate);

    expect((await listed(delegateToken)).toSorted()).toEqual([booking.id, own.id].toSorted());
  });
});

describe('the family’s gifts and pages from abroad, on the occasion client (decision 1119)', () => {
  const gift = (giver: string) => ({
    op: 'WRITE',
    key: randomUUID(),
    giver,
    method: 'CASH',
    amountMinor: 500_100,
    note: null,
    writtenAt: new Date().toISOString(),
  });

  it('can’t be read by a venue’s tenant client, even in that venue', async () => {
    const tenant = app.get(TenantContext);
    const { client } = app.get(TenantPrismaService);

    await app.get(ClsService).run(async () => {
      tenant.enter(venue.id);

      for (const read of [
        () => client.gift.findMany(),
        () => client.abroadPage.findMany(),
        () => client.blessing.findMany(),
        // The guest list and its function's event too (decision 1120).
        () => client.household.findMany(),
        () => client.functionEvent.findMany(),
      ]) {
        await expect(read()).rejects.toThrow(/not tenant-owned/);
      }
    });
  });

  it('reads one function’s gifts on the occasion client, and no other function’s', async () => {
    const [ourHost, theirHost] = [newMobile(), newMobile()];
    const ours = await heldFor(ourHost);
    const theirs = await heldFor(theirHost);

    // Agreed, so the gift table is open; the quote and its advance are P1's, not this test's.
    await prisma.booking.updateMany({
      where: { id: { in: [ours.id, theirs.id] } },
      data: { status: 'CONFIRMED', heldUntil: null },
    });

    for (const [booking, host, giver] of [
      [ours, ourHost, 'Thapa family'],
      [theirs, theirHost, 'Rai family'],
    ] as const) {
      const token = await prove(host);

      await asFamily(token)
        .send('post', `/bookings/${booking.id}/gifts/ops`, { ops: [gift(giver)] })
        .expect(200);
    }

    const member = await prisma.occasionMember.findFirstOrThrow({
      where: { occasionId: ours.id, role: 'HOST' },
      select: { id: true, phone: true, role: true, name: true, permissions: true },
    });
    // Awaited inside the context: a Prisma query runs when it is awaited, not when it is made.
    const read = await app.get(ClsService).run(async () => {
      app.get(OccasionContext).enter(ours.id, member);

      return await app
        .get(OccasionPrismaService)
        .client.gift.findMany({ select: { bookingId: true } });
    });

    expect(read).toEqual([{ bookingId: ours.id }]);
  });
});
