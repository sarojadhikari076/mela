import { FEATURES, type FeatureMap, type Membership } from '@mela/contracts';

/** Riverside Events as `GET /v1/me` lists it to its owner, every feature on. */
export const RIVERSIDE: Membership = {
  id: '019a0000-0000-7000-8000-0000000000b1',
  name: 'Riverside Events',
  slug: 'riverside-events',
  brandColor: 'RED',
  currency: 'GBP',
  offers: 'TICKETS',
  country: 'GB',
  timeZone: 'Europe/London',
  supportEmail: 'hello@riverside.example',
  supportPhone: '',
  termsVersion: null,
  role: 'owner',
  suspension: null,
  features: Object.fromEntries(FEATURES.map((feature) => [feature, true])) as FeatureMap,
};
