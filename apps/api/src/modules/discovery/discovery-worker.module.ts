import { Module } from '@nestjs/common';

import { MediaModule } from '../media/index.js';

import { DiscoveryService } from './application/discovery.service.js';
import { ListingPricesService } from './application/listing-prices.service.js';
import { DiscoveryPagesRepository } from './infrastructure/discovery-pages.repository.js';
import { ListingPricesRepository } from './infrastructure/listing-prices.repository.js';
import { ListingSearchRepository } from './infrastructure/listing-search.repository.js';

/**
 * The worker's side: the card prices the catalog records, and what the catalog's public event
 * service reads to price one. No controllers load here.
 */
@Module({
  imports: [MediaModule],
  providers: [
    DiscoveryPagesRepository,
    DiscoveryService,
    ListingPricesRepository,
    ListingPricesService,
    ListingSearchRepository,
  ],
  exports: [DiscoveryService, ListingPricesService],
})
export class DiscoveryWorkerModule {}
