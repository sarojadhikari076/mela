import { z } from 'zod';

import { LANGUAGES } from './languages.js';
import { pageQuerySchema, pageSchema } from './pagination.js';
import { phoneSchema } from './phone.js';

/**
 * The services a function needs, in doc 24's eight groups and the order its categories table lists
 * them, plus "something else". The vendor waitlist asks for them now (decision 1104); Phase K's K2
 * builds its category tree on the same names.
 */
export const VENDOR_CATEGORIES = [
  'VENUE',
  'PHOTO_VIDEO',
  'MAKEUP_MEHENDI',
  'DRESS_TAILOR',
  'DECOR_TENT',
  'CATERING',
  'MUSIC',
  'PANDIT',
  'OTHER',
] as const;

/** Where a vendor is based: the Valley's three districts, where the marketplace opens first (decision 1090), or elsewhere. */
export const VENDOR_AREAS = ['KATHMANDU', 'LALITPUR', 'BHAKTAPUR', 'ELSEWHERE'] as const;

/** How the vendor reached the list: the page on its own, or with the owner at a visit (`?from=visit`). */
export const VENDOR_INTEREST_SOURCES = ['WEB', 'VISIT'] as const;

const NAME_MAX = 100;
const TOWN_MAX = 80;
const LINK_MAX = 300;
const NOTE_MAX = 1_000;

/** A page of their work: Facebook, Instagram, TikTok or a website, as an https address. */
const linkSchema = z
  .string()
  .trim()
  .max(LINK_MAX, `Use ${String(LINK_MAX)} characters or fewer`)
  .transform((link) => (link === '' || /^https?:\/\//i.test(link) ? link : `https://${link}`))
  .pipe(
    z.union([
      z.literal(''),
      z.httpUrl({ error: 'Enter a web address, like facebook.com/yourpage' }),
    ]),
  );

/**
 * What a vendor sends from the storefront's `/vendors` page to join the waitlist (decision 1104).
 * One row a number: the same number sending again updates what it said.
 */
export const createVendorInterestSchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1, 'Enter your name')
      .max(NAME_MAX, `Use ${String(NAME_MAX)} characters or fewer`),
    /** The name families know the business by, if it has one. */
    business: z
      .string()
      .trim()
      .max(NAME_MAX, `Use ${String(NAME_MAX)} characters or fewer`)
      .default(''),
    phone: phoneSchema,
    email: z
      .union([
        z.literal(''),
        z
          .string()
          .trim()
          .toLowerCase()
          .pipe(z.email('Enter an email address, like you@example.com')),
      ])
      .default(''),
    categories: z
      .array(z.enum(VENDOR_CATEGORIES))
      .min(1, 'Choose at least one service')
      .max(VENDOR_CATEGORIES.length)
      .transform((categories) => [...new Set(categories)]),
    area: z.enum(VENDOR_AREAS, 'Choose where you are based'),
    /** Named only when the area is elsewhere: Pokhara, Butwal, Dharan. */
    town: z
      .string()
      .trim()
      .max(TOWN_MAX, `Use ${String(TOWN_MAX)} characters or fewer`)
      .default(''),
    link: linkSchema.default(''),
    note: z
      .string()
      .trim()
      .max(NOTE_MAX, `Use ${String(NOTE_MAX)} characters or fewer`)
      .default(''),
    source: z.enum(VENDOR_INTEREST_SOURCES).default('WEB'),
    /** The page's, which Mela answers them in. */
    language: z.enum(LANGUAGES).optional(),
    /** Hidden from people. A bot that fills every field fills this too (decision 265). */
    website: z.string().max(200).default(''),
  })
  .refine(({ area, town }) => area !== 'ELSEWHERE' || town !== '', {
    path: ['town'],
    message: 'Enter the town you are based in',
  });

/** The same answer whether the number was new or already on the list, so the form reveals neither. */
export const vendorInterestReceiptSchema = z.object({ received: z.literal(true) });

export const platformVendorInterestSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  business: z.string(),
  phone: z.string(),
  email: z.string(),
  categories: z.array(z.enum(VENDOR_CATEGORIES)),
  area: z.enum(VENDOR_AREAS),
  town: z.string(),
  link: z.string(),
  note: z.string(),
  source: z.enum(VENDOR_INTEREST_SOURCES),
  language: z.enum(LANGUAGES),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const listPlatformVendorInterestQuerySchema = pageQuerySchema.extend({
  category: z.enum(VENDOR_CATEGORIES).optional(),
  area: z.enum(VENDOR_AREAS).optional(),
});

/** How many vendors offer each service in each area: the density K0 and MK are measured by. */
export const vendorInterestCountsSchema = z.object({
  total: z.number().int().min(0),
  byCategory: z.array(
    z.object({
      category: z.enum(VENDOR_CATEGORIES),
      total: z.number().int().min(0),
      inValley: z.number().int().min(0),
    }),
  ),
});

export const platformVendorInterestListSchema = pageSchema(platformVendorInterestSchema).extend({
  counts: vendorInterestCountsSchema,
});

export type VendorCategory = (typeof VENDOR_CATEGORIES)[number];
export type VendorArea = (typeof VENDOR_AREAS)[number];
export type VendorInterestSource = (typeof VENDOR_INTEREST_SOURCES)[number];
export type CreateVendorInterest = z.infer<typeof createVendorInterestSchema>;
export type VendorInterestReceipt = z.infer<typeof vendorInterestReceiptSchema>;
export type PlatformVendorInterest = z.infer<typeof platformVendorInterestSchema>;
export type PlatformVendorInterestList = z.infer<typeof platformVendorInterestListSchema>;
export type ListPlatformVendorInterestQuery = z.infer<typeof listPlatformVendorInterestQuerySchema>;
export type VendorInterestCounts = z.infer<typeof vendorInterestCountsSchema>;
