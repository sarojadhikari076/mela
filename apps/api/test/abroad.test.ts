/* eslint-disable max-lines -- one flow, the page from abroad end to end: the host's settings, what a
   stranger with the link reads, blessings and the hall screen, the QR image and what the venue
   can't see belong together, and split they would each rebuild the family's way in. */
import {
  MAX_BLESSINGS,
  abroadPageSchema,
  abroadSettingsSchema,
  hallScreenSchema,
  sagunQrUploadSchema,
  type BookingView,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import sharp from 'sharp';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { FamilyDoor } from './support/family-proof.js';
import { familyCodeHandler } from './support/handlers.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * The page from abroad (doc 22, P2e; decisions 958 to 965). The host opens it and sets the stream
 * and how to send sagun; anyone with its link reads the least about the function and leaves a
 * blessing, which waits for the host; the hall's screen shows what the host let through. The venue
 * reads none of it, and a closed page, a cancelled function and a wrong key are one 404.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let owner: Account;
let venue: Venue;
let handler: ReturnType<typeof familyCodeHandler>;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const door = new FamilyDoor({ app: () => app, sms: () => sms, handler: () => handler });
const { newMobile } = quotes;
const { prove, as, codeOf } = door;
const STREAM = 'https://www.youtube.com/live/shrestha-wedding';

/** A function the family has agreed, at the venue, on a fresh evening in its first hall. */
async function agreedFor(mobile: string) {
  const booking = await desk.logEnquiry(venue.id, {
    phone: mobile,
    slot: { hallId: venue.hallA, shiftId: venue.evening, date: desk.freshDate() },
    then: 'HOLD',
  });

  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: 'CONFIRMED', heldUntil: null },
  });

  return booking;
}

const settingsPath = (booking: BookingView) => `/bookings/${booking.id}/abroad`;

async function open(token: string, booking: BookingView, change: object = {}) {
  const saved = await as(token)
    .send('put', settingsPath(booking), {
      isOpen: true,
      streamUrl: STREAM,
      sagunNote: 'NIC Asia, Hari Shrestha\nOr the QR below',
      ...change,
    })
    .expect(200);

  return abroadSettingsSchema.parse(saved.body);
}

const publicly = (key: string, rest = '') =>
  request(app.getHttpServer()).get(`/v1/abroad/${key}${rest}`);

const bless = (key: string, name: string, message = 'Badhai cha!') =>
  request(app.getHttpServer()).post(`/v1/abroad/${key}/blessings`).send({ name, message });

async function hostSettings(token: string, booking: BookingView) {
  return abroadSettingsSchema.parse((await as(token).get(settingsPath(booking)).expect(200)).body);
}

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

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await app.close();
});

describe('the host’s page from abroad', () => {
  it('is closed and keyless until the host first saves it, then opens by a random key', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);

    expect(await hostSettings(token, booking)).toEqual({
      isOpen: false,
      key: null,
      streamUrl: null,
      sagunNote: null,
      sagunQrUrl: null,
      blessings: [],
    });

    const saved = await open(token, booking);

    expect(saved.key).toMatch(/^[\w-]{22}$/);
    expect(saved.key).not.toContain(booking.id.slice(0, 8));
    // Saving again keeps the link.
    expect((await open(token, booking, { sagunNote: null })).key).toBe(saved.key);
  });

  it('shows anyone with the link the least: the function, the stream and how to send sagun', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const { key } = await open(await prove(host), booking);
    const page = abroadPageSchema.parse((await publicly(key ?? '').expect(200)).body);
    const { name: venueName } = await prisma.organization.findUniqueOrThrow({
      where: { id: venue.id },
    });

    expect(page).toMatchObject({
      familyName: booking.familyName,
      occasion: booking.occasion,
      date: booking.slot?.date,
      venueName,
      streamUrl: STREAM,
      sagun: { note: 'NIC Asia, Hari Shrestha\nOr the QR below', qrUrl: null },
      blessings: [],
      takesBlessings: true,
    });
    expect(page.startMinute).toEqual(expect.any(Number));

    const said = JSON.stringify(page);

    for (const secret of [booking.id, host, 'Shubha', 'totalMinor', 'plates', 'phone']) {
      expect(said).not.toContain(secret);
    }
  });

  it('takes a stream only from YouTube or Facebook over https (decision 960)', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);

    for (const streamUrl of ['http://www.youtube.com/live/x', 'https://example.com/live']) {
      await as(token)
        .send('put', settingsPath(booking), { isOpen: true, streamUrl, sagunNote: null })
        .expect(422);
    }
  });
});

describe('who reaches the page from abroad', () => {
  it('is the host’s alone to manage', async () => {
    const host = newMobile();
    const son = newMobile();
    const booking = await agreedFor(host);
    const hostToken = await prove(host);

    await as(hostToken)
      .send('post', `/bookings/${booking.id}/delegates`, {
        name: 'Anish',
        phone: son,
        country: 'NP',
        permissions: ['MONEY', 'GIFTS'],
      })
      .expect(201);

    const sonToken = await prove(son);

    expect(codeOf((await as(sonToken).get(settingsPath(booking)).expect(403)).body)).toBe(
      'NOT_THE_HOST',
    );
    await as(sonToken)
      .send('put', settingsPath(booking), {
        isOpen: true,
        streamUrl: null,
        sagunNote: null,
      })
      .expect(403);
  });

  it('is one 404 for a wrong key, a closed page, a hold and a cancelled function', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);
    const { key } = await open(token, booking);

    await publicly('not-a-key').expect(404);
    await publicly('A'.repeat(22)).expect(404);

    await open(token, booking, { isOpen: false });
    expect(codeOf((await publicly(key ?? '').expect(404)).body)).toBe('ABROAD_PAGE_NOT_FOUND');
    await open(token, booking);
    await publicly(key ?? '').expect(200);

    await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: 'Moved abroad' },
    });
    await publicly(key ?? '').expect(404);
    await bless(key ?? '', 'Asha').expect(404);
    // A closed page stays closable; it can't be opened again for a cancelled function.
    await open(token, booking, { isOpen: false });
    expect(
      codeOf(
        (
          await as(token)
            .send('put', settingsPath(booking), {
              isOpen: true,
              streamUrl: null,
              sagunNote: null,
            })
            .expect(409)
        ).body,
      ),
    ).toBe('ABROAD_PAGE_CLOSED');
  });
});

describe('blessings (decision 961)', () => {
  it('wait for the host, then show on the page and the hall screen, and can be hidden', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);
    const key = (await open(token, booking)).key ?? '';

    await bless(key, 'Asha in Tokyo', 'Dherai dherai badhai!').expect(202);
    await bless(key, 'Spam', 'Buy cheap watches').expect(202);

    const waiting = await hostSettings(token, booking);

    expect(waiting.blessings.map(({ name, status }) => [name, status])).toEqual([
      ['Asha in Tokyo', 'PENDING'],
      ['Spam', 'PENDING'],
    ]);
    expect(abroadPageSchema.parse((await publicly(key).expect(200)).body).blessings).toEqual([]);

    const [asha, spam] = waiting.blessings;

    await as(token)
      .send('patch', `${settingsPath(booking)}/blessings/${asha?.id ?? ''}`, { status: 'SHOWN' })
      .expect(200);
    await as(token)
      .send('patch', `${settingsPath(booking)}/blessings/${spam?.id ?? ''}`, { status: 'HIDDEN' })
      .expect(200);

    const page = abroadPageSchema.parse((await publicly(key).expect(200)).body);
    const screen = hallScreenSchema.parse((await publicly(key, '/screen').expect(200)).body);

    expect(page.blessings.map(({ name }) => name)).toEqual(['Asha in Tokyo']);
    expect(screen).toMatchObject({
      familyName: booking.familyName,
      blessings: [{ name: 'Asha in Tokyo', message: 'Dherai dherai badhai!' }],
    });

    await as(token)
      .send('patch', `${settingsPath(booking)}/blessings/${asha?.id ?? ''}`, { status: 'HIDDEN' })
      .expect(200);
    expect(
      hallScreenSchema.parse((await publicly(key, '/screen').expect(200)).body).blessings,
    ).toEqual([]);
  });

  it('refuse a blessing from another page’s host to decide', async () => {
    const host = newMobile();
    const other = newMobile();
    const booking = await agreedFor(host);
    const othersBooking = await agreedFor(other);
    const key = (await open(await prove(host), booking)).key ?? '';

    await bless(key, 'Asha').expect(202);

    const blessing = await prisma.blessing.findFirstOrThrow({ where: { page: { key } } });

    await as(await prove(other))
      .send('patch', `${settingsPath(othersBooking)}/blessings/${blessing.id}`, { status: 'SHOWN' })
      .expect(404);
  });

  it('stop at the page’s limit, and the page says it takes no more', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const key = (await open(await prove(host), booking)).key ?? '';
    const page = await prisma.abroadPage.findUniqueOrThrow({ where: { key } });

    await prisma.blessing.createMany({
      data: Array.from({ length: MAX_BLESSINGS }, (_, index) => ({
        organizationId: page.organizationId,
        pageId: page.id,
        name: `Guest ${String(index)}`,
        message: 'Badhai',
      })),
    });

    expect(codeOf((await bless(key, 'One too many').expect(422)).body)).toBe('BLESSING_LIMIT');
    expect(abroadPageSchema.parse((await publicly(key).expect(200)).body).takesBlessings).toBe(
      false,
    );
  });

  it('need the bot check once the storefront has Turnstile', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const key = (await open(await prove(host), booking)).key ?? '';
    const env = app.get(EnvService);
    const real = env.get.bind(env);

    vi.spyOn(env, 'get').mockImplementation((name: Parameters<typeof env.get>[0]) =>
      name === 'TURNSTILE_SECRET_KEY' ? 'a-test-turnstile-secret' : real(name),
    );

    expect(codeOf((await bless(key, 'A script').expect(403)).body)).toBe('BOT_CHECK_FAILED');
  });
});

describe('the family’s QR image (decision 963)', () => {
  it('goes to storage, is re-encoded and published, and replaced or taken down', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);
    const key = (await open(token, booking)).key ?? '';
    const qr = await sharp({
      create: { width: 300, height: 300, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    const upload = sagunQrUploadSchema.parse(
      (
        await as(token)
          .send('post', `${settingsPath(booking)}/qr`, {
            contentType: 'image/png',
            sizeBytes: qr.length,
          })
          .expect(200)
      ).body,
    );

    expect(
      (
        await fetch(upload.uploadUrl, {
          method: 'PUT',
          headers: upload.uploadHeaders,
          body: new Uint8Array(qr),
        })
      ).status,
    ).toBe(200);

    const settings = abroadSettingsSchema.parse(
      (
        await as(token)
          .send('post', `${settingsPath(booking)}/qr/${upload.uploadId}/complete`)
          .expect(200)
      ).body,
    );

    expect(settings.sagunQrUrl).toMatch(/\/abroad\/[\w-]+\/[\w-]+\.webp$/);

    const image = await fetch(settings.sagunQrUrl ?? '');

    expect((await sharp(Buffer.from(await image.arrayBuffer())).metadata()).format).toBe('webp');
    expect(abroadPageSchema.parse((await publicly(key).expect(200)).body).sagun?.qrUrl).toBe(
      settings.sagunQrUrl,
    );

    await as(token)
      .send('delete', `${settingsPath(booking)}/qr`)
      .expect(200);
    expect((await hostSettings(token, booking)).sagunQrUrl).toBeNull();
    expect((await fetch(settings.sagunQrUrl ?? '')).status).not.toBe(200);
  });

  it('refuses to complete an upload that never arrived', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);

    await open(token, booking);
    expect(
      codeOf(
        (
          await as(token)
            .send('post', `${settingsPath(booking)}/qr/${crypto.randomUUID()}/complete`)
            .expect(409)
        ).body,
      ),
    ).toBe('SAGUN_QR_NOT_UPLOADED');
  });
});

describe('what the venue reads (rule 4)', () => {
  it('carries no blessing, stream or link on any venue screen or its audit log', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const key = (await open(await prove(host), booking)).key ?? '';

    await bless(key, 'Asha in Tokyo', 'Dherai badhai from Shinjuku').expect(202);

    const venueSees = JSON.stringify([
      await desk.bookingOf(booking.id),
      (await desk.read(desk.path(venue.id, '/bookings')).expect(200)).body,
      (await desk.read(desk.path(venue.id, `/bookings/${booking.id}/function-sheet`)).expect(200))
        .body,
      (await desk.read(`/v1/organizations/${venue.id}/audit-log`).expect(200)).body,
    ]);

    for (const secret of [key, 'Asha', 'Shinjuku', 'shrestha-wedding', 'NIC Asia']) {
      expect(venueSees).not.toContain(secret);
    }

    // A venue member's session is an account like any other (decision 1124): its mobiles aren't
    // the family's, so the booking isn't there for it.
    await desk.read(`/v1/family/bookings/${booking.id}/abroad`).expect(404);
  });
});
