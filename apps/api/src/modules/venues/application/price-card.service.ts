import type {
  BookingTerms,
  BookingTermsInput,
  MenuPackageInput,
  MenuPackageView,
  PeakPriceInput,
  PeakPriceView,
  VenueAddOnInput,
  VenueAddOnView,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { PriceCardRepository } from '../infrastructure/price-card.repository.js';

import { VenueChanges } from './venue-changes.js';

/**
 * A venue's packages, add-ons, peak prices and booking terms (decisions 673 and 674). Prices are
 * the business's, so only owners and admins change them (decision 671); a quote will copy what it
 * used, so changing one never reprices a booking already quoted.
 */
@Injectable()
export class PriceCardService {
  constructor(
    private readonly prices: PriceCardRepository,
    private readonly changes: VenueChanges,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  createPackage(input: MenuPackageInput): Promise<MenuPackageView> {
    return this.changes.run('package', 'added', (tx) => this.prices.createPackage(tx, input));
  }

  updatePackage(id: string, input: MenuPackageInput): Promise<MenuPackageView> {
    return this.changes.run('package', 'changed', (tx) => this.prices.updatePackage(tx, id, input));
  }

  removePackage(id: string): Promise<void> {
    return this.changes.remove('package', id, (tx) =>
      this.prices.archivePackage(tx, id, this.clock.now()),
    );
  }

  createAddOn(input: VenueAddOnInput): Promise<VenueAddOnView> {
    return this.changes.run('addOn', 'added', (tx) => this.prices.createAddOn(tx, input));
  }

  updateAddOn(id: string, input: VenueAddOnInput): Promise<VenueAddOnView> {
    return this.changes.run('addOn', 'changed', (tx) => this.prices.updateAddOn(tx, id, input));
  }

  removeAddOn(id: string): Promise<void> {
    return this.changes.remove('addOn', id, (tx) =>
      this.prices.archiveAddOn(tx, id, this.clock.now()),
    );
  }

  createPeakPrice(input: PeakPriceInput): Promise<PeakPriceView> {
    return this.changes.run('peakPrice', 'added', (tx) => this.prices.createPeakPrice(tx, input));
  }

  updatePeakPrice(id: string, input: PeakPriceInput): Promise<PeakPriceView> {
    return this.changes.run('peakPrice', 'changed', (tx) =>
      this.prices.updatePeakPrice(tx, id, input),
    );
  }

  removePeakPrice(id: string): Promise<void> {
    return this.changes.remove('peakPrice', id, (tx) => this.prices.deletePeakPrice(tx, id));
  }

  /** Recorded under the organisation, since a venue has one set of terms. */
  async setTerms(input: BookingTermsInput): Promise<BookingTerms> {
    const { terms } = await this.changes.run('terms', 'changed', async (tx) => ({
      id: this.tenant.organizationId,
      name: 'Booking terms',
      terms: await this.prices.setTerms(tx, input),
    }));

    return terms;
  }
}
