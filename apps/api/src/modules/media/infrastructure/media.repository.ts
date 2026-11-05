import { Injectable } from '@nestjs/common';
import type { ImageKind } from '@ticketpulse/contracts';
import { MAX_IMAGES_PER_EVENT } from '@ticketpulse/contracts';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '../../../core/tenancy/tenant-prisma.service.js';
import { TooManyImagesError } from '../domain/media-errors.js';

export type MediaRecord = {
  id: string;
  kind: ImageKind;
  status: 'PENDING' | 'READY';
  width: number | null;
  height: number | null;
};

const FIELDS = { id: true, kind: true, status: true, width: true, height: true } as const;

type MarkReadyArgs = { width: number; height: number };

@Injectable()
export class MediaRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  create(eventId: string, kind: ImageKind): Promise<MediaRecord> {
    const { organizationId } = this.tenant;

    return this.prisma.client.$transaction(async (transaction) => {
      if ((await transaction.media.count({ where: { eventId } })) >= MAX_IMAGES_PER_EVENT) {
        throw new TooManyImagesError();
      }

      return transaction.media.create({
        data: { eventId, kind, organizationId },
        select: FIELDS,
      });
    });
  }

  find(id: string, eventId: string): Promise<MediaRecord | null> {
    return this.prisma.client.media.findFirst({ where: { id, eventId }, select: FIELDS });
  }

  async findReady(eventId: string, ids: string[]): Promise<MediaRecord[]> {
    return this.prisma.client.media.findMany({
      where: { eventId, id: { in: ids }, status: 'READY' },
      select: FIELDS,
    });
  }

  async createReady(
    transaction: TenantTransaction,
    eventId: string,
    images: readonly MediaRecord[],
  ): Promise<void> {
    for (const { id, kind, width, height } of images) {
      await transaction.media.create({
        data: {
          id,
          kind,
          width,
          height,
          eventId,
          status: 'READY',
          organizationId: this.tenant.organizationId,
        },
      });
    }
  }

  markReady(id: string, size: MarkReadyArgs): Promise<MediaRecord> {
    return this.prisma.client.media.update({
      where: { id },
      data: { ...size, status: 'READY' },
      select: FIELDS,
    });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.client.media.deleteMany({ where: { id } });
  }
}
