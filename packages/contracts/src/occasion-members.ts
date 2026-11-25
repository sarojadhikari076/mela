import { z } from 'zod';

import { OCCASION_PERMISSIONS, OCCASION_ROLES } from './occasions.js';
import { smsNumberFields } from './phone.js';
import { singleLine } from './text.js';

/**
 * The people a function belongs to (K1.2, ADR 0013): the host, and up to ten co-hosts the host
 * adds by name and mobile, each proving their own number with a code. Doc 22's delegates,
 * generalised: a co-host sees the function and does only what the host chose.
 */

export const MAX_COHOSTS = 10;
export const MEMBER_NAME_MAX_LENGTH = 80;
/** Co-hosts a host may add in a day, across every function they host. */
export const COHOSTS_ADDED_A_DAY = 20;

const memberName = singleLine(MEMBER_NAME_MAX_LENGTH).min(1, 'Enter their name');

const permissions = z
  .array(z.enum(OCCASION_PERMISSIONS))
  .max(OCCASION_PERMISSIONS.length)
  .refine((chosen) => new Set(chosen).size === chosen.length, 'Choose each once');

/** Someone the host trusts, as the host adds them: a name, a mobile, what they may do. */
export const newOccasionMemberSchema = z.strictObject({
  name: memberName,
  ...smsNumberFields,
  permissions,
});

export type NewOccasionMember = z.infer<typeof newOccasionMemberSchema>;

export const occasionMemberChangeSchema = z
  .strictObject({ name: memberName.optional(), permissions: permissions.optional() })
  .refine((change) => Object.keys(change).length > 0, 'Change something');

export type OccasionMemberChange = z.infer<typeof occasionMemberChangeSchema>;

export const occasionMemberSchema = z.object({
  id: z.uuid(),
  role: z.enum(OCCASION_ROLES),
  name: z.string(),
  phone: z.string(),
  /** Every permission for the host, whatever the row lists. */
  permissions: z.array(z.enum(OCCASION_PERMISSIONS)),
  addedAt: z.iso.datetime(),
});

export type OccasionMember = z.infer<typeof occasionMemberSchema>;

/** The host first, then co-hosts in the order they were added. */
export const occasionMemberListSchema = z.object({ members: z.array(occasionMemberSchema) });

export type OccasionMemberList = z.infer<typeof occasionMemberListSchema>;
