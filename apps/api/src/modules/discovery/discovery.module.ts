import { Module } from '@nestjs/common';

import { MediaModule } from '../media/index.js';

import { OrganizerPlacesController } from './api/organizer-places.controller.js';
import { PublicDiscoveryController } from './api/public-discovery.controller.js';
import { DiscoveryService } from './application/discovery.service.js';
import { EventPlacement } from './application/event-placement.service.js';
import { ListingPricesService } from './application/listing-prices.service.js';
import { CurationRepository } from './infrastructure/curation.repository.js';
import { DiscoveryPagesRepository } from './infrastructure/discovery-pages.repository.js';
import { ListingPricesRepository } from './infrastructure/listing-prices.repository.js';
import { ListingSearchRepository } from './infrastructure/listing-search.repository.js';
import { PlacesRepository } from './infrastructure/places.repository.js';
import { SearchBudget } from './infrastructure/search-budget.js';

/**
 * Cities, venues and artists shared across the platform, and the public listing that browses them
 * (doc 12, stream C). Depends on no business module but media, so the catalog and events can
 * depend on it.
 */
@Module({
  imports: [MediaModule],
  controllers: [OrganizerPlacesController, PublicDiscoveryController],
  providers: [
    CurationRepository,
    DiscoveryPagesRepository,
    DiscoveryService,
    EventPlacement,
    ListingPricesRepository,
    ListingPricesService,
    ListingSearchRepository,
    PlacesRepository,
    SearchBudget,
  ],
  exports: [CurationRepository, DiscoveryService, EventPlacement, ListingPricesService],
})
export class DiscoveryModule {}
