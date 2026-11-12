import { z } from 'zod';

import { brandColorSchema } from './branding.js';
import { EVENT_TYPES, publicPlaceSchema } from './event.js';

/** A page of the public listing. Small, because each card carries an image. */
export const DISCOVERY_PAGE_SIZE = 24;
const DISCOVERY_MAX_PAGE_SIZE = 48;
/** The home page's staff-chosen shelf never holds more than this. */
export const FEATURED_LIMIT = 12;
const DISCOVERY_QUERY_MAX_LENGTH = 100;
/** An organiser's profile links: their site and a few social pages. */
export const PROFILE_LINKS_MAX = 5;
export const PROFILE_ABOUT_MAX_LENGTH = 2000;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const slugParam = z.string().max(120).regex(SLUG);

/**
 * The public listing's filters (decision 525). Every one is optional and they combine with AND.
 * `price=FREE` keeps free events; `maxPrice` keeps those whose all-in from price is at most that
 * many minor units of `currency`, since a price only means something in one currency.
 */
export const publicEventSearchSchema = z
  .object({
    q: z.string().trim().max(DISCOVERY_QUERY_MAX_LENGTH).optional(),
    city: slugParam.optional(),
    artist: slugParam.optional(),
    venue: slugParam.optional(),
    organizer: slugParam.optional(),
    category: z.enum(EVENT_TYPES).optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
    price: z.enum(['FREE']).optional(),
    maxPrice: z.coerce.number().int().min(0).max(100_000_000).optional(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .optional(),
    /** Events held outside Nepal, for Nepalis abroad: any listed event not in an NP city. */
    abroad: z.enum(['true']).optional(),
    featured: z.enum(['true']).optional(),
    cursor: z.string().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(DISCOVERY_MAX_PAGE_SIZE).default(DISCOVERY_PAGE_SIZE),
  })
  .strict()
  .refine(({ maxPrice, currency }) => (maxPrice === undefined) === (currency === undefined), {
    message: 'Give a currency with a top price',
    path: ['currency'],
  })
  .refine(({ from, to }) => from === undefined || to === undefined || from < to, {
    message: 'End the dates after they start',
    path: ['to'],
  });

export const publicCitySchema = publicPlaceSchema.extend({
  countryCode: z.string().length(2),
  timezone: z.string(),
  /** Listed events still to end there. */
  upcomingCount: z.number().int(),
});

export const publicCityListSchema = z.object({ items: z.array(publicCitySchema) });

export const publicArtistSchema = z.object({
  slug: z.string(),
  name: z.string(),
  upcomingCount: z.number().int(),
});

export const publicVenueSchema = z.object({
  slug: z.string(),
  name: z.string(),
  address: z.string(),
  place: publicPlaceSchema,
  upcomingCount: z.number().int(),
});

export const publicOrganizerSchema = z.object({
  slug: z.string(),
  name: z.string(),
  about: z.string(),
  links: z.array(z.url()),
  logoUrl: z.url().nullable(),
  brandColor: brandColorSchema,
  upcomingCount: z.number().int(),
});

/** An artist or venue page a sitemap should list, with when it last changed. */
const sitemapPageSchema = z.object({ slug: z.string(), updatedAt: z.iso.datetime() });

/** The artist and venue pages with a listed event still to come, for the storefront's sitemap. */
export const publicSitemapSchema = z.object({
  artists: z.array(sitemapPageSchema),
  venues: z.array(sitemapPageSchema),
});

export type PublicEventSearch = z.infer<typeof publicEventSearchSchema>;
export type PublicCity = z.infer<typeof publicCitySchema>;
export type PublicCityList = z.infer<typeof publicCityListSchema>;
export type PublicArtist = z.infer<typeof publicArtistSchema>;
export type PublicVenue = z.infer<typeof publicVenueSchema>;
export type PublicOrganizer = z.infer<typeof publicOrganizerSchema>;
export type PublicSitemap = z.infer<typeof publicSitemapSchema>;
