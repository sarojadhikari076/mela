import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import type { ImageKind, ImageUpload, ImageUploadInput, ImageView } from '@ticketpulse/contracts';
import { MAX_IMAGE_BYTES } from '@ticketpulse/contracts';
import { z } from 'zod';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import type { TenantTransaction } from '../../../core/tenancy/tenant-prisma.service.js';
import { Clock } from '../../../core/time/clock.js';
import { imageKey } from '../domain/image-keys.js';
import { IMAGE_LIMITS } from '../domain/image-limits.js';
import {
  ImageNotFoundError,
  ImageNotUploadedError,
  ImageNotUsableError,
  InvalidImageError,
} from '../domain/media-errors.js';
import { reencodeImage, type ReencodedImage } from '../infrastructure/image-processor.js';
import { MediaRepository, type MediaRecord } from '../infrastructure/media.repository.js';
import { ObjectStorage, UPLOAD_EXPIRY_SECONDS } from '../infrastructure/object-storage.js';

export type ImageCopy = { from: string; copy: MediaRecord };

/**
 * Images go straight from the browser to storage, never through the API (doc 16), and only become
 * public once `complete` has checked and re-encoded them.
 */
@Injectable()
export class MediaService {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: ObjectStorage,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  private uploadKey(id: string): string {
    return `${this.tenant.organizationId}/${id}`;
  }

  private imageKey(id: string): string {
    return imageKey(this.tenant.organizationId, id);
  }

  private toView({ id, kind, width, height }: MediaRecord): ImageView {
    return {
      id,
      kind,
      url: this.storage.publicUrlOf(this.imageKey(id)),
      width: width ?? 0,
      height: height ?? 0,
    };
  }

  /** Worked out from the id, so showing an image costs no query. */
  publicUrl(imageId: string | null): string | null {
    return imageId === null ? null : this.storage.publicUrlOf(this.imageKey(imageId));
  }

  /** For a list that spans organisers, where there's no tenant to read it from. */
  publicUrlIn(organizationId: string, imageId: string | null): string | null {
    return imageId === null ? null : this.storage.publicUrlOf(imageKey(organizationId, imageId));
  }

  async prepareUpload(
    eventId: string,
    { kind, contentType, sizeBytes }: ImageUploadInput,
  ): Promise<ImageUpload> {
    const { id } = await this.media.create(eventId, kind);
    const uploadUrl = await this.storage.presignUpload(this.uploadKey(id), contentType, sizeBytes);
    const expiresAt = this.clock.now().getTime() + UPLOAD_EXPIRY_SECONDS * 1_000;

    return {
      id,
      uploadUrl,
      uploadHeaders: { 'Content-Type': contentType },
      expiresAt: new Date(expiresAt).toISOString(),
    };
  }

  private async discard(id: string): Promise<void> {
    await this.storage.removeUpload(this.uploadKey(id));
    await this.media.remove(id);
  }

  private async reencode(key: string, record: MediaRecord): Promise<ReencodedImage> {
    const size = await this.storage.uploadSize(key);

    if (size === null) {
      throw new ImageNotUploadedError();
    }

    try {
      // Storage enforces the signed length, and this stops a host that doesn't reaching sharp.
      if (size > MAX_IMAGE_BYTES) {
        throw new InvalidImageError();
      }

      return await reencodeImage(await this.storage.readUpload(key), IMAGE_LIMITS[record.kind]);
    } catch (error) {
      if (error instanceof InvalidImageError) {
        await this.discard(record.id);
      }

      throw error;
    }
  }

  /** Safe to repeat, so a browser that lost the response can simply ask again. */
  async complete(eventId: string, id: string): Promise<ImageView> {
    const record = z.uuid().safeParse(id).success ? await this.media.find(id, eventId) : null;

    if (!record) {
      throw new ImageNotFoundError();
    }

    if (record.status === 'READY') {
      return this.toView(record);
    }

    const key = this.uploadKey(id);
    const { data, width, height } = await this.reencode(key, record);

    await this.storage.publish(this.imageKey(id), data);

    const ready = await this.media.markReady(id, { width, height });

    await this.storage.removeUpload(key);

    return this.toView(ready);
  }

  /**
   * Images belong to one event and their address comes from their id, so a copy needs its own
   * file. This runs before the database transaction. If that fails, a file goes unused, which is
   * harmless, and nothing ever points at a file that isn't there.
   */
  async copyFiles(eventId: string, ids: string[]): Promise<ImageCopy[]> {
    const images = await this.media.findReady(eventId, ids);

    return Promise.all(
      images.map(async (image) => {
        const copy = { ...image, id: randomUUID() };

        await this.storage.copyPublished(this.imageKey(image.id), this.imageKey(copy.id));

        return { from: image.id, copy };
      }),
    );
  }

  recordCopies(
    transaction: TenantTransaction,
    eventId: string,
    copies: readonly ImageCopy[],
  ): Promise<void> {
    return this.media.createReady(
      transaction,
      eventId,
      copies.map(({ copy }) => copy),
    );
  }

  /** How other modules check an image before pointing at it. */
  async assertUsable(eventId: string, imageId: string, kind: ImageKind): Promise<void> {
    const record = await this.media.find(imageId, eventId);

    if (record?.kind !== kind || record.status !== 'READY') {
      throw new ImageNotUsableError();
    }
  }
}
