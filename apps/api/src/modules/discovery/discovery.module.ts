import { Module } from '@nestjs/common';

import { MediaModule } from '../media/index.js';

import { PublicDiscoveryController } from './api/public-discovery.controller.js';
import { DiscoveryService } from './application/discovery.service.js';
import { ListingPricesService } from './application/listing-prices.service.js';
import { DiscoveryPagesRepository } from './infrastructure/discovery-pages.repository.js';
import { ListingPricesRepository } from './infrastructure/listing-prices.repository.js';
import { ListingSearchRepository } from './infrastructure/listing-search.repository.js';

/**
 * Cities, venues and artists shared across the platform, and the public listing that browses them
 * (doc 12, stream C). Depends on no business module but media, so the catalog and events can
 * depend on it.
 */
@Module({
  imports: [MediaModule],
  controllers: [PublicDiscoveryController],
  providers: [
    DiscoveryPagesRepository,
    DiscoveryService,
    ListingPricesRepository,
    ListingPricesService,
    ListingSearchRepository,
  ],
  exports: [DiscoveryService, ListingPricesService],
})
export class DiscoveryModule {}
