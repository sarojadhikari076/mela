import { Injectable } from '@nestjs/common';

import {
  ListingPricesRepository,
  type CardPrices,
  type DuePricing,
} from '../infrastructure/listing-prices.repository.js';

/**
 * The catalog's way in to the card prices it works out (decision 523). The table is this module's,
 * so the write is too; the catalog only says what the price is.
 */
@Injectable()
export class ListingPricesService {
  constructor(private readonly prices: ListingPricesRepository) {}

  due(now: Date, staleBefore: Date, limit: number): Promise<DuePricing[]> {
    return this.prices.due(now, staleBefore, limit);
  }

  record(eventId: string, prices: CardPrices, at: Date): Promise<void> {
    return this.prices.record(eventId, prices, at);
  }
}
