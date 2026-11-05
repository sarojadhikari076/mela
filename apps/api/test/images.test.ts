import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import {
  eventSchema,
  imageSchema,
  imageUploadSchema,
  MAX_IMAGE_BYTES,
  MAX_IMAGES_PER_EVENT,
  problemSchema,
  ticketTypeSchema,
} from '@ticketpulse/contracts';
import sharp from 'sharp';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { EnvService } from '../src/core/config/env.service.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import { Clock } from '../src/core/time/clock.js';
import { MediaSweep } from '../src/modules/media/application/media-sweep.service.js';
import { ObjectStorage } from '../src/modules/media/infrastructure/object-storage.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { photo } from './support/images.js';

const eventDetails = {
  name: 'Riverside Festival',
  description: '',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

/** What the API hands back for a browser to PUT the file to storage with. */
type SignedUpload = { uploadUrl: string; uploadHeaders: Record<string, string> };

describe('event images', () => {
  let app: INestApplication<App>;
  let owner: Account;
  let organizationId: string;
  let eventId: string;
  let categoryId: string;

  const send = (method: 'post' | 'put', account: Account, path: string) =>
    request(app.getHttpServer())
      [method](path)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

  const eventPath = (event = eventId, org = organizationId) =>
    `/v1/organizations/${org}/events/${event}`;

  async function newEvent(): Promise<string> {
    const response = await send('post', owner, `/v1/organizations/${organizationId}/events`)
      .send(eventDetails)
      .expect(201);

    return (response.body as { id: string }).id;
  }

  const askToUpload = (change: object = {}, event = eventId, account = owner) =>
    send('post', account, `${eventPath(event)}/images`).send({
      kind: 'EVENT_COVER',
      contentType: 'image/jpeg',
      sizeBytes: 1000,
      ...change,
    });

  async function requestUpload(file: Buffer, change: object = {}, event = eventId) {
    const response = await askToUpload({ sizeBytes: file.length, ...change }, event).expect(201);

    return imageUploadSchema.parse(response.body);
  }

  const putFile = ({ uploadUrl, uploadHeaders }: SignedUpload, file: Buffer) =>
    fetch(uploadUrl, { method: 'PUT', headers: uploadHeaders, body: new Uint8Array(file) });

  const complete = (id: string, event = eventId) =>
    send('post', owner, `${eventPath(event)}/images/${id}/complete`).send();

  /** The whole journey a browser makes. */
  async function uploadImage(change: object = {}, event = eventId) {
    const file = await photo();
    const upload = await requestUpload(file, change, event);

    expect((await putFile(upload, file)).status).toBe(200);

    return imageSchema.parse((await complete(upload.id, event).expect(200)).body);
  }

  const setArtwork = (kind: string, imageId: string | null) =>
    send('put', owner, `${eventPath()}/artwork`).send({ kind, imageId });

  const ticket = (change: object = {}) => ({
    categoryId,
    name: 'Tour T-Shirt',
    description: '',
    itemType: 'MERCHANDISE',
    saleMode: 'STANDALONE',
    visibility: 'PUBLIC',
    kind: 'PAID',
    priceMinor: 2000,
    currency: 'GBP',
    ownCapacity: 100,
    poolIds: [],
    salesStartsAt: null,
    salesEndsAt: null,
    validFrom: null,
    validUntil: null,
    releaseAfterId: null,
    minPerOrder: 1,
    maxPerOrder: 10,
    maxPerParent: null,
    minimumAge: null,
    parentIds: [],
    optionGroupIds: [],
    imageId: null,
    ...change,
  });

  beforeAll(async () => {
    app = await createHttpApp();
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
  });

  beforeEach(async () => {
    eventId = await newEvent();

    const response = await send('post', owner, `${eventPath()}/ticket-categories`)
      .send({ name: 'Merchandise', description: '' })
      .expect(201);

    categoryId = (response.body as { id: string }).id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('uploading', () => {
    it('re-encodes a photo to WebP, with no metadata, at a public address', async () => {
      const image = await uploadImage();
      const response = await fetch(image.url);
      const body = Buffer.from(await response.arrayBuffer());

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/webp');
      expect((await sharp(body).metadata()).format).toBe('webp');
      expect(body.includes('SecretCamera')).toBe(false);
      expect(image).toMatchObject({ kind: 'EVENT_COVER', width: 600, height: 400 });
    });

    it('keeps an upload private, and removes it once it’s been processed', async () => {
      const file = await photo();
      const upload = await requestUpload(file);

      await putFile(upload, file);

      const raw = new URL(upload.uploadUrl);
      const anonymous = `${raw.origin}${raw.pathname}`;

      expect((await fetch(anonymous)).status).toBe(403);

      const storage = app.get(ObjectStorage, { strict: false });
      const key = raw.pathname.split('/').slice(2).join('/');

      expect(await storage.uploadSize(key)).toBe(file.length);

      await complete(upload.id).expect(200);

      expect(await storage.uploadSize(key)).toBeNull();
    });

    it('sizes each kind of image for its use', async () => {
      const file = await photo(1500, 1500);
      const upload = await requestUpload(file, { kind: 'EVENT_LOGO' });

      await putFile(upload, file);

      expect(imageSchema.parse((await complete(upload.id).expect(200)).body)).toMatchObject({
        width: 512,
        height: 512,
      });
    });

    it('gives the same answer when completed twice', async () => {
      const file = await photo();
      const upload = await requestUpload(file);

      await putFile(upload, file);

      const first = imageSchema.parse((await complete(upload.id).expect(200)).body);
      const second = imageSchema.parse((await complete(upload.id).expect(200)).body);

      expect(second).toEqual(first);
    });

    it('lets storage refuse a file of another size, or another type', async () => {
      const file = await photo();
      const upload = await requestUpload(file);

      expect((await putFile(upload, Buffer.concat([file, file]))).status).toBe(403);
      expect(
        (
          await fetch(upload.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': 'text/html' },
            body: new Uint8Array(file),
          })
        ).status,
      ).toBe(403);
    });

    it.each([
      ['a type that isn’t allowed', { contentType: 'image/svg+xml' }],
      ['a file that’s too big', { sizeBytes: MAX_IMAGE_BYTES + 1 }],
      ['an empty file', { sizeBytes: 0 }],
      ['an unknown kind', { kind: 'BANNER' }],
    ])('refuses to prepare for %s', async (_name, change) => {
      await askToUpload(change).expect(422);
    });

    it('says when nothing was uploaded', async () => {
      const upload = await requestUpload(await photo());
      const response = await complete(upload.id).expect(409);

      expect(problemSchema.parse(response.body).code).toBe('IMAGE_NOT_UPLOADED');
    });

    it('refuses a file that isn’t really an image, and clears it away', async () => {
      const fake = Buffer.from('<html><script>alert(1)</script></html>');
      const upload = await requestUpload(fake, { contentType: 'image/png' });

      expect((await putFile(upload, fake)).status).toBe(200);

      const response = await complete(upload.id).expect(422);

      expect(problemSchema.parse(response.body).code).toBe('INVALID_IMAGE');
      await complete(upload.id).expect(404);
    });

    it('limits how many images an event can hold', async () => {
      await app.get(PrismaService).media.createMany({
        data: Array.from({ length: MAX_IMAGES_PER_EVENT }, () => ({
          organizationId,
          eventId,
          kind: 'EVENT_COVER' as const,
        })),
      });

      const response = await askToUpload().expect(422);

      expect(problemSchema.parse(response.body).code).toBe('TOO_MANY_IMAGES');
    });

    it('only signs for the configured uploads bucket', async () => {
      const upload = await requestUpload(await photo());

      expect(new URL(upload.uploadUrl).pathname).toContain(
        app.get(EnvService).get('STORAGE_UPLOADS_BUCKET'),
      );
    });
  });

  describe('on an event', () => {
    it('shows the cover and logo, without changing the version an editor holds', async () => {
      const cover = await uploadImage();
      const logo = await uploadImage({ kind: 'EVENT_LOGO' });

      await setArtwork('EVENT_COVER', cover.id).expect(200);

      const response = await setArtwork('EVENT_LOGO', logo.id).expect(200);
      const event = eventSchema.parse(response.body);

      expect(event).toMatchObject({ coverImageUrl: cover.url, logoImageUrl: logo.url, version: 1 });

      const list = await request(app.getHttpServer())
        .get(`/v1/organizations/${organizationId}/events`)
        .set('Cookie', owner.cookie)
        .expect(200);

      expect(
        (list.body as { items: { id: string; coverImageUrl: string }[] }).items.find(
          ({ id }) => id === eventId,
        )?.coverImageUrl,
      ).toBe(cover.url);
    });

    it('takes an image off again', async () => {
      const cover = await uploadImage();

      await setArtwork('EVENT_COVER', cover.id).expect(200);

      const response = await setArtwork('EVENT_COVER', null).expect(200);

      expect(eventSchema.parse(response.body).coverImageUrl).toBeNull();
    });

    it('keeps its artwork through a normal edit', async () => {
      const cover = await uploadImage();

      await setArtwork('EVENT_COVER', cover.id).expect(200);

      const response = await request(app.getHttpServer())
        .patch(eventPath())
        .set('Cookie', owner.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .set('If-Match', '1')
        .send({ ...eventDetails, name: 'Renamed' })
        .expect(200);

      expect(eventSchema.parse(response.body).coverImageUrl).toBe(cover.url);
    });

    it('refuses an image made for something else', async () => {
      const logo = await uploadImage({ kind: 'EVENT_LOGO' });
      const response = await setArtwork('EVENT_COVER', logo.id).expect(422);

      expect(problemSchema.parse(response.body).code).toBe('IMAGE_NOT_USABLE');
    });

    it('refuses an image that hasn’t finished uploading', async () => {
      const upload = await requestUpload(await photo());

      await setArtwork('EVENT_COVER', upload.id).expect(422);
    });

    it('refuses another event’s image', async () => {
      const other = await uploadImage({}, await newEvent());

      await setArtwork('EVENT_COVER', other.id).expect(422);
    });

    it('is refused by the database too, if code ever gets it wrong', async () => {
      const other = await uploadImage({}, await newEvent());

      await expect(
        app.get(PrismaService).event.update({
          where: { id: eventId },
          data: { coverImageId: other.id },
        }),
      ).rejects.toThrow();
    });
  });

  describe('on a ticket', () => {
    const createTicket = (change: object) =>
      send('post', owner, `${eventPath()}/ticket-types`).send(ticket(change));

    it('shows the image, and copies it with a duplicated ticket', async () => {
      const image = await uploadImage({ kind: 'TICKET_IMAGE' });
      const created = ticketTypeSchema.parse(
        (await createTicket({ imageId: image.id }).expect(201)).body,
      );

      expect(created).toMatchObject({ imageId: image.id, imageUrl: image.url });

      const copy = await send('post', owner, `${eventPath()}/ticket-types/${created.id}/duplicate`)
        .send()
        .expect(201);

      expect(ticketTypeSchema.parse(copy.body).imageUrl).toBe(image.url);
    });

    it('refuses a cover, or another event’s image', async () => {
      const cover = await uploadImage();
      const other = await uploadImage({ kind: 'TICKET_IMAGE' }, await newEvent());

      for (const imageId of [cover.id, other.id]) {
        const response = await createTicket({ imageId }).expect(422);

        expect(problemSchema.parse(response.body).code).toBe('IMAGE_NOT_USABLE');
      }
    });
  });

  describe('cleaning up', () => {
    const DAY_MS = 24 * 60 * 60 * 1_000;
    const prisma = () => app.get(PrismaService);
    const storage = () => app.get(ObjectStorage, { strict: false });
    const sweep = () => new MediaSweep(prisma(), storage(), app.get(Clock)).run();
    const age = (id: string, days: number) =>
      prisma().media.update({
        where: { id },
        data: { createdAt: new Date(Date.now() - days * DAY_MS) },
      });
    const isPublished = async (url: string) => (await fetch(url)).status === 200;

    it('removes what nobody uses once it is old, and keeps everything else', async () => {
      const used = await uploadImage();
      const replaced = await uploadImage();
      const recent = await uploadImage();
      const file = await photo();
      const unfinished = await requestUpload(file);

      expect((await putFile(unfinished, file)).status).toBe(200);
      await setArtwork('EVENT_COVER', used.id).expect(200);
      await age(used.id, 400);
      await age(replaced.id, 31);
      await age(unfinished.id, 2);

      await sweep();

      const left = await prisma().media.findMany({
        where: { id: { in: [used.id, replaced.id, recent.id, unfinished.id] } },
        select: { id: true },
      });

      expect(left.map(({ id }) => id).sort()).toEqual([used.id, recent.id].sort());
      expect(await isPublished(used.url)).toBe(true);
      expect(await isPublished(recent.url)).toBe(true);
      expect(await isPublished(replaced.url)).toBe(false);
      expect(await storage().uploadSize(`${organizationId}/${unfinished.id}`)).toBeNull();
    });

    it('keeps an old image a ticket still shows', async () => {
      const image = await uploadImage({ kind: 'TICKET_IMAGE' });

      await send('post', owner, `${eventPath()}/ticket-types`)
        .send(ticket({ imageId: image.id }))
        .expect(201);
      await age(image.id, 400);
      await sweep();

      expect(await prisma().media.count({ where: { id: image.id } })).toBe(1);
    });
  });

  describe('who can reach it', () => {
    it('stops door staff preparing an upload or changing artwork', async () => {
      const door = await createAccount(app);

      await addMember(app, organizationId, door, 'door_staff');

      await askToUpload({}, eventId, door).expect(403);
      await send('post', door, `${eventPath()}/images/${randomUUID()}/complete`).send().expect(403);
      await send('put', door, `${eventPath()}/artwork`)
        .send({ kind: 'EVENT_COVER', imageId: null })
        .expect(403);
    });

    it('treats another organisation’s image as missing', async () => {
      const rival = await createAccount(app);
      const rivalOrganization = (await createOrganization(app, rival)).id;
      const created = await send('post', rival, `/v1/organizations/${rivalOrganization}/events`)
        .send(eventDetails)
        .expect(201);
      const rivalEvent = (created.body as { id: string }).id;
      const image = await uploadImage();

      await send(
        'post',
        rival,
        `${eventPath(rivalEvent, rivalOrganization)}/images/${image.id}/complete`,
      )
        .send()
        .expect(404);
      await send('put', rival, `${eventPath(rivalEvent, rivalOrganization)}/artwork`)
        .send({ kind: 'EVENT_COVER', imageId: image.id })
        .expect(422);
    });

    it('refuses an upload for an event that doesn’t exist', async () => {
      await askToUpload({}, randomUUID()).expect(404);
    });

    it('treats a badly formed id as missing', async () => {
      await complete('not-a-uuid').expect(404);
    });
  });
});
