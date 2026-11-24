import type { ListPlatformVendorInterestQuery, PlatformVendorInterestList } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { toPage } from '#core/http/pagination.js';

import { toPlatformVendorInterest, VendorInterestRepository } from '../../vendors/index.js';

/** The vendor waitlist for staff: a page of vendors, and how many offer each service where. */
@Injectable()
export class PlatformVendorInterestService {
  constructor(private readonly interest: VendorInterestRepository) {}

  async list(query: ListPlatformVendorInterestQuery): Promise<PlatformVendorInterestList> {
    const [{ rows, total }, counts] = await Promise.all([
      this.interest.list(query),
      this.interest.counts(),
    ]);

    return { ...toPage(rows.map(toPlatformVendorInterest), total, query), counts };
  }
}
