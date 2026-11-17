import { Module } from '@nestjs/common';

import { OrganizationsModule } from '../organizations/index.js';

import { PriceCardController } from './api/price-card.controller.js';
import { VenueController } from './api/venue.controller.js';
import { PriceCardService } from './application/price-card.service.js';
import { VenueChanges } from './application/venue-changes.js';
import { VenueService } from './application/venue.service.js';
import { HallsRepository } from './infrastructure/halls.repository.js';
import { PriceCardRepository } from './infrastructure/price-card.repository.js';

/**
 * Mela for venues (doc 22): a palace's halls, shifts, price card and booking terms. New beside
 * ticketing, sharing only tenancy, roles, audit and the organisation (decision 662). HTTP only:
 * nothing here runs in the worker yet.
 */
@Module({
  imports: [OrganizationsModule],
  controllers: [VenueController, PriceCardController],
  providers: [HallsRepository, PriceCardRepository, PriceCardService, VenueChanges, VenueService],
})
export class VenuesModule {}
