import { Module } from '@nestjs/common';

import { MediaModule } from '../media/index.js';

import { DiscoveryService } from './application/discovery.service.js';
import { EventPlacement } from './application/event-placement.service.js';
import { ListingPricesService } from './application/listing-prices.service.js';
import { DiscoveryPagesRepository } from './infrastructure/discovery-pages.repository.js';
import { ListingPricesRepository } from './infrastructure/listing-prices.repository.js';
import { ListingSearchRepository } from './infrastructure/listing-search.repository.js';
import { PlacesRepository } from './infrastructure/places.repository.js';
import { SearchBudget } from './infrastructure/search-budget.js';

/**
 * The worker's side: the card prices the catalog records, and what the catalog's public event
 * service reads to price one. No controllers load here.
 */
@Module({
  imports: [MediaModule],
  providers: [
    DiscoveryPagesRepository,
    DiscoveryService,
    EventPlacement,
    ListingPricesRepository,
    ListingPricesService,
    ListingSearchRepository,
    PlacesRepository,
    SearchBudget,
  ],
  exports: [DiscoveryService, EventPlacement, ListingPricesService],
})
export class DiscoveryWorkerModule {}
