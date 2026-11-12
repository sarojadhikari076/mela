import { z } from 'zod';

import { SUPPORTED_CURRENCIES } from './currency.js';
import { orNull } from './nullable.js';
import { platformReasonTextSchema } from './platform.js';

/** How loudly a notice shows: a note, a warning, or something that stops work (decision 500). */
export const ANNOUNCEMENT_SEVERITIES = ['INFO', 'WARNING', 'CRITICAL'] as const;

/** Who sees it: every organiser, those selling in one currency, or chosen organisations. */
export const ANNOUNCEMENT_AUDIENCES = ['EVERYONE', 'CURRENCY', 'ORGANIZATIONS'] as const;

export const ANNOUNCEMENT_STATES = ['SCHEDULED', 'SHOWING', 'ENDED'] as const;

const TITLE_MAX = 120;
const BODY_MAX = 600;
const MAX_ORGANIZATIONS = 200;

const titleSchema = z
  .string()
  .trim()
  .min(1, 'Write a title')
  .max(TITLE_MAX, `Use ${TITLE_MAX} characters or fewer`);
const bodySchema = z
  .string()
  .trim()
  .min(1, 'Write the message')
  .max(BODY_MAX, `Use ${BODY_MAX} characters or fewer`);

/** The fields of a new notice, which the console's form shares before its own checks. */
export const announcementFieldsSchema = z.strictObject({
  titleEn: titleSchema,
  bodyEn: bodySchema,
  titleNe: titleSchema,
  bodyNe: bodySchema,
  severity: z.enum(ANNOUNCEMENT_SEVERITIES),
  audience: z.enum(ANNOUNCEMENT_AUDIENCES),
  currency: z.enum(SUPPORTED_CURRENCIES).optional(),
  organizationIds: z.array(z.uuid()).max(MAX_ORGANIZATIONS).optional(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  reason: platformReasonTextSchema,
});

/** What staff write: both languages, since every organiser reads the dashboard in one of them. */
export const createAnnouncementSchema = announcementFieldsSchema
  .refine(({ startsAt, endsAt }) => endsAt > startsAt, {
    path: ['endsAt'],
    message: 'End it after it starts',
  })
  .refine(({ audience, currency }) => audience !== 'CURRENCY' || currency !== undefined, {
    path: ['currency'],
    message: 'Choose a currency',
  })
  .refine(
    ({ audience, organizationIds }) =>
      audience !== 'ORGANIZATIONS' || (organizationIds?.length ?? 0) > 0,
    { path: ['organizationIds'], message: 'Choose at least one organisation' },
  );

/** One notice as an organiser's dashboard shows it, in both languages to pick from. */
export const announcementSchema = z.object({
  id: z.uuid(),
  titleEn: z.string(),
  bodyEn: z.string(),
  titleNe: z.string(),
  bodyNe: z.string(),
  severity: z.enum(ANNOUNCEMENT_SEVERITIES),
  endsAt: z.iso.datetime(),
});

export const announcementListSchema = z.object({ items: z.array(announcementSchema) });

/** The console's view: who sees it, when, and how many have dismissed it. */
export const platformAnnouncementSchema = announcementSchema.extend({
  audience: z.enum(ANNOUNCEMENT_AUDIENCES),
  currency: orNull(z.enum(SUPPORTED_CURRENCIES)),
  organizationIds: z.array(z.uuid()),
  startsAt: z.iso.datetime(),
  state: z.enum(ANNOUNCEMENT_STATES),
  createdByName: z.string(),
  createdAt: z.iso.datetime(),
  dismissals: z.number().int(),
});

export const platformAnnouncementListSchema = z.object({
  items: z.array(platformAnnouncementSchema),
});

export type AnnouncementSeverity = (typeof ANNOUNCEMENT_SEVERITIES)[number];
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];
export type AnnouncementState = (typeof ANNOUNCEMENT_STATES)[number];
export type CreateAnnouncement = z.infer<typeof createAnnouncementSchema>;
export type Announcement = z.infer<typeof announcementSchema>;
export type AnnouncementList = z.infer<typeof announcementListSchema>;
export type PlatformAnnouncement = z.infer<typeof platformAnnouncementSchema>;
export type PlatformAnnouncementList = z.infer<typeof platformAnnouncementListSchema>;
