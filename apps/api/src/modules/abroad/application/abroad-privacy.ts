import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { ObjectStorage } from '../../media/index.js';
import { AbroadRepository } from '../infrastructure/abroad.repository.js';

/**
 * The page from abroad in a family's erasure (decision 965): the pages of the bookings erased,
 * their blessings and the family's QR image go with the family, in the erasure's transaction; the
 * images are taken down once it commits.
 */
@Injectable()
export class AbroadPrivacy {
  constructor(
    private readonly pages: AbroadRepository,
    private readonly storage: ObjectStorage,
  ) {}

  /** Erases the pages and returns what to take down from storage once the transaction commits. */
  eraseFor(transaction: Prisma.TransactionClient, bookingIds: readonly string[]) {
    return this.pages.erase(transaction, bookingIds);
  }

  async takeDown(imageKeys: readonly string[]): Promise<void> {
    await Promise.all(imageKeys.map((key) => this.storage.removePublished(key)));
  }
}
