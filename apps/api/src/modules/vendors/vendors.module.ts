import { Module } from '@nestjs/common';

import { VendorInterestController } from './api/vendor-interest.controller.js';
import { VendorInterestService } from './application/vendor-interest.service.js';
import { VendorInterestRepository } from './infrastructure/vendor-interest.repository.js';

/**
 * Vendors for families' functions (doc 24, Phase K). Today only the waitlist (decision 1104), which
 * staff read through `platform-admin`; K2 adds vendors' pages, packages and calendars.
 */
@Module({
  controllers: [VendorInterestController],
  providers: [VendorInterestService, VendorInterestRepository],
  exports: [VendorInterestRepository],
})
export class VendorsModule {}
