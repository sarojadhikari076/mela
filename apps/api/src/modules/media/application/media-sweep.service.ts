import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { PrismaService } from '../../../core/database/prisma.service.js';
import { Clock } from '../../../core/time/clock.js';
import { imageKey } from '../domain/image-keys.js';
import { ObjectStorage } from '../infrastructure/object-storage.js';

const DAY_MS = 24 * 60 * 60 * 1_000;
/** An upload nobody finished was never public, and its link lapsed long before this. */
const UNFINISHED_DAYS = 1;
/**
 * A replaced cover stays in emails already sent, so it outlives its use by a month, past when
 * anyone rereads a confirmation. Doc 14, decision 283.
 */
const UNUSED_DAYS = 30;
const BATCH = 200;

/** Nothing shows it: no event's cover or logo, and no ticket's image. */
const UNUSED: Prisma.MediaWhereInput = {
  covers: { none: {} },
  logos: { none: {} },
  ticketTypes: { none: {} },
};

type Swept = { id: string; organizationId: string; status: 'PENDING' | 'READY' };

/**
 * Clears images nobody uses, across every organisation, so storage doesn't grow without end and
 * an event's 200 images aren't used up by old ones. Runs in the worker, with no tenant.
 */
@Injectable()
export class MediaSweep {
  private readonly logger = new Logger(MediaSweep.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ObjectStorage,
    private readonly clock: Clock,
  ) {}

  async run(): Promise<{ unfinished: number; unused: number }> {
    const now = this.clock.now().getTime();
    const unfinished = await this.sweep({
      status: 'PENDING',
      createdAt: { lt: new Date(now - UNFINISHED_DAYS * DAY_MS) },
    });
    const unused = await this.sweep({
      status: 'READY',
      createdAt: { lt: new Date(now - UNUSED_DAYS * DAY_MS) },
      ...UNUSED,
    });

    if (unfinished + unused > 0) {
      this.logger.log({ unfinished, unused }, 'Removed images nobody uses');
    }

    return { unfinished, unused };
  }

  private async sweep(where: Prisma.MediaWhereInput): Promise<number> {
    const found = await this.prisma.media.findMany({
      where,
      select: { id: true, organizationId: true, status: true },
      orderBy: { createdAt: 'asc' },
      take: BATCH,
    });
    let removed = 0;

    for (const image of found) {
      removed += (await this.remove(image, where)) ? 1 : 0;
    }

    return removed;
  }

  /**
   * The row goes first, and only while it still matches, so an image someone chose a moment ago is
   * kept. A file left behind by a storage error costs space, never a broken page.
   */
  private async remove(image: Swept, where: Prisma.MediaWhereInput): Promise<boolean> {
    const { count } = await this.prisma.media.deleteMany({ where: { ...where, id: image.id } });

    if (count === 0) {
      return false;
    }

    const key =
      image.status === 'READY'
        ? imageKey(image.organizationId, image.id)
        : `${image.organizationId}/${image.id}`;

    try {
      await (image.status === 'READY'
        ? this.storage.removePublished(key)
        : this.storage.removeUpload(key));
    } catch (error) {
      this.logger.warn({ error, key }, 'Could not remove an image file');
    }

    return true;
  }
}
