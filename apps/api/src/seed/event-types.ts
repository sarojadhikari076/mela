import type { CurrencyCode, EventType, RefundPolicy } from '@mela/contracts';

export type SeedTicket = {
  name: string;
  category: string;
  description?: string;
  kind: 'PAID' | 'FREE' | 'DONATION';
  priceMinor: number;
  pools?: string[];
  ownCapacity?: number;
  ownSold?: number;
  /** Reaches events seeded before this ticket existed. Existing events otherwise stay as they are. */
  addedLater?: boolean;
  itemType?: 'ADMISSION' | 'MERCHANDISE' | 'PARKING' | 'CAMPING' | 'FOOD_AND_DRINK' | 'UPGRADE';
  saleMode?: 'STANDALONE' | 'ADD_ON';
  status?: 'DRAFT' | 'ACTIVE' | 'PAUSED';
  visibility?: 'PUBLIC' | 'HIDDEN_WHEN_UNAVAILABLE' | 'UNLISTED' | 'STAFF_ONLY';
  salesStartsAt?: string;
  salesEndsAt?: string;
  validFrom?: string;
  validUntil?: string;
  releaseAfter?: string;
  maxPerOrder?: number;
  maxPerParent?: number;
  minimumAge?: number;
  parents?: string[];
};

export type SeedOption = {
  name: string;
  description?: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TEXT';
  scope?: 'PER_ITEM' | 'PER_ORDER';
  isRequired?: boolean;
  isSensitive?: boolean;
  tickets: string[];
  choices?: { name: string; priceChangeMinor?: number; capacity?: number; sold?: number }[];
};

/** Two colours for generated artwork, so screens show real images without any stored files. */
export type SeedArt = [from: string, to: string];

export type SeedEvent = {
  /** What its prices and orders are in. Left out, the default, as every Riverside event is. */
  currency?: CurrencyCode;
  /** Where its times are shown. Left out, the UK's. */
  timezone?: string;
  cover?: SeedArt;
  logo?: SeedArt;
  ticketImages?: Record<string, SeedArt>;
  name: string;
  slug: string;
  description: string;
  venueName: string;
  venueAddress: string;
  city: string;
  status?: 'DRAFT' | 'PUBLISHED';
  eventType?: EventType;
  summary?: string;
  minimumAge?: number;
  refundPolicy?: RefundPolicy;
  startsAt: string;
  endsAt: string;
  categories: string[];
  pools: { name: string; capacity: number; sold?: number; held?: number }[];
  tickets: SeedTicket[];
  options?: SeedOption[];
};
