import type { S3Client } from '@aws-sdk/client-s3';
import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import type { PrismaClient } from '@ticketpulse/db';
import sharp from 'sharp';

import { imageKey } from '../modules/media/domain/image-keys.js';
import { CACHE_FOREVER } from '../modules/media/infrastructure/object-storage.js';

import type { SeedArt, SeedEvent } from './event-data.js';

const UPLOADS_BUCKET = process.env.STORAGE_UPLOADS_BUCKET ?? '';

const PUBLIC_BUCKET = process.env.STORAGE_PUBLIC_BUCKET ?? '';

export function artwork([from, to]: SeedArt, width: number, height: number): Promise<Buffer> {
  const radius = Math.round(height / 3);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}">
    <defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="72%" cy="38%" r="${String(radius)}" fill="#fff" fill-opacity="0.14"/>
    <circle cx="30%" cy="72%" r="${String(radius * 2)}" fill="#000" fill-opacity="0.14"/>
  </svg>`;

  return sharp(Buffer.from(svg)).webp().toBuffer();
}

/** Local storage only, so the bucket rules for real hosts live in doc 10. */
export async function createBuckets(storage: S3Client): Promise<void> {
  for (const Bucket of [UPLOADS_BUCKET, PUBLIC_BUCKET]) {
    await storage.send(new CreateBucketCommand({ Bucket })).catch((error: unknown) => {
      if ((error as Error).name !== 'BucketAlreadyOwnedByYou') {
        throw error;
      }
    });
  }
}

/**
 * Empties both buckets, so `pnpm db:reset` leaves no object behind whose row has just been dropped.
 * Keys are made from a media id, so a reset would otherwise add another set on every run.
 */
export async function emptyBuckets(storage: S3Client): Promise<number> {
  let removed = 0;

  for (const Bucket of [UPLOADS_BUCKET, PUBLIC_BUCKET]) {
    let ContinuationToken: string | undefined;

    do {
      const page = await storage
        .send(new ListObjectsV2Command({ Bucket, ContinuationToken }))
        .catch(() => undefined);
      const keys = (page?.Contents ?? []).flatMap(({ Key }) => (Key ? [{ Key }] : []));

      if (keys.length > 0) {
        await storage.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: keys } }));
        removed += keys.length;
      }

      ContinuationToken = page?.NextContinuationToken;
    } while (ContinuationToken);
  }

  return removed;
}

type SeedImageArgs = {
  prisma: PrismaClient;
  storage: S3Client;
  organizationId: string;
  eventId: string;
};

async function seedImage(
  context: SeedImageArgs,
  kind: 'EVENT_COVER' | 'EVENT_LOGO' | 'TICKET_IMAGE',
  art: SeedArt,
  [width, height]: [number, number],
): Promise<string> {
  const { prisma, storage, organizationId, eventId } = context;
  const { id } = await prisma.media.create({
    data: { organizationId, eventId, kind, status: 'READY', width, height },
  });

  await storage.send(
    new PutObjectCommand({
      Bucket: PUBLIC_BUCKET,
      Key: imageKey(organizationId, id),
      Body: await artwork(art, width, height),
      ContentType: 'image/webp',
      CacheControl: CACHE_FOREVER,
    }),
  );

  return id;
}

/** Runs once for each event, and leaves alone anything an organiser has chosen since. */
export async function seedArtwork(
  prisma: PrismaClient,
  storage: S3Client,
  organizationId: string,
  seed: SeedEvent,
) {
  const event = await prisma.event.findUnique({ where: { slug: seed.slug } });

  if (!event || (await prisma.media.findFirst({ where: { eventId: event.id } }))) {
    return;
  }

  const context = { prisma, storage, organizationId, eventId: event.id };

  if (seed.cover) {
    const coverImageId = await seedImage(context, 'EVENT_COVER', seed.cover, [1600, 900]);

    await prisma.event.update({ where: { id: event.id }, data: { coverImageId } });
  }

  if (seed.logo) {
    const logoImageId = await seedImage(context, 'EVENT_LOGO', seed.logo, [512, 512]);

    await prisma.event.update({ where: { id: event.id }, data: { logoImageId } });
  }

  for (const [name, art] of Object.entries(seed.ticketImages ?? {})) {
    const imageId = await seedImage(context, 'TICKET_IMAGE', art, [800, 800]);

    await prisma.ticketType.updateMany({ where: { eventId: event.id, name }, data: { imageId } });
  }
}
