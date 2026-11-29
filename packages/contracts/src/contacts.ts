import { z } from 'zod';

import { HOUSEHOLD_NAME_MAX_LENGTH, MAX_INVITED } from './family-guests.js';
import { orNull } from './nullable.js';
import { OCCASION_KINDS, OCCASION_STATUSES } from './occasion-kinds.js';
import { phoneSchema, SMS_COUNTRY_CODES } from './phone.js';
import { optionalEmailInput, singleLine } from './text.js';

/**
 * An account's own address book (ADR 0014, decision 1126): the households it invites, kept once
 * and picked for each function. Its tags are the account's own words, such as "Mother's side".
 */

/** As many as a family keeps, with room for an office's list; a script's is stopped. */
export const MAX_CONTACTS = 2_000;
export const MAX_CONTACT_TAGS = 8;
export const CONTACT_TAG_MAX_LENGTH = 30;
/** The most picked at once, as a list of a few hundred is invited in a few goes. */
export const MAX_CONTACTS_INVITED_AT_ONCE = 200;

const tag = singleLine(CONTACT_TAG_MAX_LENGTH).min(1);

const sameTag = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

/** Tags trimmed, each once whatever its case, as first written, and few enough to read. */
const tags = z
  .array(tag)
  .max(MAX_CONTACT_TAGS, `Keep to ${String(MAX_CONTACT_TAGS)} tags`)
  .transform((given) =>
    given.filter((each, index) => given.findIndex((other) => sameTag(other, each)) === index),
  );

/** A contact as the account adds or changes it. A mobile is optional, as a household's is. */
export const contactInputSchema = z.strictObject({
  name: singleLine(HOUSEHOLD_NAME_MAX_LENGTH).min(1, 'Enter the household’s name'),
  /** How many the household is usually invited for; each invitation copies it. */
  invited: z.int().min(1, 'Invite at least one person').max(MAX_INVITED),
  phone: z.union([z.literal(''), phoneSchema]),
  country: z.enum(SMS_COUNTRY_CODES),
  /** Where an invitation is emailed when no Mela account has the mobile (ADR 0015). */
  email: optionalEmailInput().default(''),
  tags,
});

export type ContactInput = z.input<typeof contactInputSchema>;

export const contactSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  invited: z.int(),
  /** E.164, or null. */
  phone: orNull(z.string()),
  /** Lower case, or null. */
  email: orNull(z.string()),
  tags: z.array(z.string()),
});

export type Contact = z.infer<typeof contactSchema>;

/** The most a phone's address book sends at once; a longer book is sent in a few goes. */
export const MAX_CONTACTS_IMPORTED_AT_ONCE = 500;

/**
 * Contacts picked from the phone's own address book (ADR 0015): only those the person picked are
 * ever sent. Each as the phone holds it: a name, and a mobile as typed (read in `country`, the
 * phone's own) or an address, or both. A mobile Mela can't read, or none, leaves the address.
 */
export const importContactsSchema = z.strictObject({
  country: z.enum(SMS_COUNTRY_CODES),
  contacts: z
    .array(
      z.strictObject({
        name: singleLine(HOUSEHOLD_NAME_MAX_LENGTH).min(1),
        phone: z.string().max(40).default(''),
        email: z.string().max(254).default(''),
      }),
    )
    .min(1)
    .max(MAX_CONTACTS_IMPORTED_AT_ONCE),
  /** One of the account's tags for all of them, such as "Office"; blank for none. */
  tag: z.union([z.literal(''), singleLine(CONTACT_TAG_MAX_LENGTH)]).default(''),
});

export type ImportContacts = z.input<typeof importContactsSchema>;

/** How many were added, and how many the account kept already, by mobile or address. */
export const importedContactsSchema = z.object({ added: z.int(), alreadyKept: z.int() });

export type ImportedContacts = z.infer<typeof importedContactsSchema>;

/** Every contact, by name, and every tag in use, for the list's filter and the picker. */
export const contactListSchema = z.object({
  contacts: z.array(contactSchema),
  tags: z.array(z.string()),
});

export type ContactList = z.infer<typeof contactListSchema>;

/** A function the contact was invited to, and what the household answered. */
export const contactInvitationSchema = z.object({
  occasionId: z.uuid(),
  kind: z.enum(OCCASION_KINDS),
  title: z.string(),
  date: orNull(z.string()),
  status: z.enum(OCCASION_STATUSES),
  invited: z.int(),
  /** How many said they are coming; null until the household answers. */
  coming: orNull(z.int()),
});

export type ContactInvitation = z.infer<typeof contactInvitationSchema>;

/**
 * A contact, and every function of the account's it was invited to, newest first: only functions
 * a mobile of the account is still on, so a co-host taken off one sees it no more.
 */
export const contactDetailSchema = z.object({
  contact: contactSchema,
  invitations: z.array(contactInvitationSchema),
});

export type ContactDetail = z.infer<typeof contactDetailSchema>;

/** Contacts picked to invite to a function, each as one household. */
export const inviteContactsSchema = z.strictObject({
  contactIds: z.array(z.uuid()).min(1).max(MAX_CONTACTS_INVITED_AT_ONCE),
});

export type InviteContacts = z.infer<typeof inviteContactsSchema>;

/** How many households were invited, and how many picked were on the list already. */
export const invitedContactsSchema = z.object({
  invited: z.int(),
  alreadyInvited: z.int(),
});

export type InvitedContacts = z.infer<typeof invitedContactsSchema>;

/** How many of a function's households became contacts, and how many already were. */
export const keptContactsSchema = z.object({
  kept: z.int(),
  alreadyKept: z.int(),
});

export type KeptContacts = z.infer<typeof keptContactsSchema>;
