import type { Prisma } from '@mela/db';
import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { drain, TimeBudget } from '#core/queue/batches.js';
import { Clock } from '#core/time/clock.js';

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
/** A file removal is a storage call, so this is some thousands of images a day. */
const BUDGET_MS = 5 * 60_000;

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
    const budget = new TimeBudget(BUDGET_MS);
    const unfinished = await this.sweep(
      { status: 'PENDING', createdAt: { lt: new Date(now - UNFINISHED_DAYS * DAY_MS) } },
      budget,
    );
    const unused = await this.sweep(
      { status: 'READY', createdAt: { lt: new Date(now - UNUSED_DAYS * DAY_MS) }, ...UNUSED },
      budget,
    );

    if (unfinished + unused > 0) {
      this.logger.log({ unfinished, unused }, 'Removed images nobody uses');
    }

    return { unfinished, unused };
  }

  /** Batch after batch, because a run is once a day and a backlog would otherwise take months. */
  private async sweep(where: Prisma.MediaWhereInput, budget: TimeBudget): Promise<number> {
    let removed = 0;

    // A row is gone, or no longer matches, once it has been looked at, so no batch repeats one.
    await drain(
      async () => {
        const found = await this.prisma.media.findMany({
          where,
          select: { id: true, organizationId: true, status: true },
          orderBy: { createdAt: 'asc' },
          take: BATCH,
        });

        for (const image of found) {
          removed += (await this.remove(image, where)) ? 1 : 0;
        }

        return found.length;
      },
      { batchSize: BATCH, budget },
    );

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
      this.logger.warn({ err: error, key }, 'Could not remove an image file');
    }

    return true;
  }
}
