import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';

export const UPLOAD_EXPIRY_SECONDS = 5 * 60;

/** Re-encoded images never change, because a replacement gets a new id. */
export const CACHE_FOREVER = 'public, max-age=31536000, immutable';

export type StorageConnection = {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
};

export function createStorageClient({
  endpoint,
  region,
  accessKeyId,
  secretAccessKey,
}: StorageConnection): S3Client {
  return new S3Client({
    endpoint,
    region,
    forcePathStyle: true,
    // The default adds a checksum of an empty body, which fails the real upload with BadDigest.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    credentials: { accessKeyId, secretAccessKey },
  });
}

/**
 * S3-compatible storage: SeaweedFS locally and Cloudflare R2 once deployed. Files arrive in a
 * private bucket, and only what the API has re-encoded reaches the public one.
 */
@Injectable()
export class ObjectStorage {
  private readonly client: S3Client;
  private readonly uploadsBucket: string;
  private readonly publicBucket: string;
  private readonly publicUrl: string;

  constructor(env: EnvService) {
    this.uploadsBucket = env.get('STORAGE_UPLOADS_BUCKET');
    this.publicBucket = env.get('STORAGE_PUBLIC_BUCKET');
    this.publicUrl = env.get('STORAGE_PUBLIC_URL');
    this.client = createStorageClient({
      endpoint: env.get('STORAGE_ENDPOINT'),
      region: env.get('STORAGE_REGION'),
      accessKeyId: env.get('STORAGE_ACCESS_KEY_ID'),
      secretAccessKey: env.get('STORAGE_SECRET_ACCESS_KEY'),
    });
  }

  /** Signing the type and length makes storage refuse any other file. */
  presignUpload(key: string, contentType: string, sizeBytes: number): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.uploadsBucket,
        Key: key,
        ContentType: contentType,
        ContentLength: sizeBytes,
      }),
      {
        expiresIn: UPLOAD_EXPIRY_SECONDS,
        signableHeaders: new Set(['content-type', 'content-length']),
      },
    );
  }

  /**
   * A link that reads one private upload for `seconds`, opening in the browser under its own name,
   * for staff looking at an organiser's documents (decision 464). Nothing else is ever read back.
   */
  presignDownload(key: string, fileName: string, seconds: number): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.uploadsBucket,
        Key: key,
        ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      }),
      { expiresIn: seconds },
    );
  }

  async uploadSize(key: string): Promise<number | null> {
    try {
      const { ContentLength } = await this.client.send(
        new HeadObjectCommand({ Bucket: this.uploadsBucket, Key: key }),
      );

      return ContentLength ?? null;
    } catch (error) {
      if (error instanceof NotFound) {
        return null;
      }

      throw error;
    }
  }

  async readUpload(key: string): Promise<Buffer> {
    const { Body } = await this.client.send(
      new GetObjectCommand({ Bucket: this.uploadsBucket, Key: key }),
    );

    if (!Body) {
      throw new Error(`Upload ${key} has no content`);
    }

    return Buffer.from(await Body.transformToByteArray());
  }

  async removeUpload(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.uploadsBucket, Key: key }));
  }

  async removePublished(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.publicBucket, Key: key }));
  }

  /** Keeps the type and cache rules, which the file was published with. */
  async copyPublished(fromKey: string, toKey: string): Promise<void> {
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.publicBucket,
        CopySource: `${this.publicBucket}/${fromKey}`,
        Key: toKey,
      }),
    );
  }

  async publish(key: string, data: Buffer): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.publicBucket,
        Key: key,
        Body: data,
        ContentType: 'image/webp',
        CacheControl: CACHE_FOREVER,
      }),
    );
  }

  publicUrlOf(key: string): string {
    return `${this.publicUrl}/${key}`;
  }
}
