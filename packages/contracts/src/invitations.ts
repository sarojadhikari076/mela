import { z } from 'zod';

import { calendarDateSchema } from './bookings.js';
import { INVITATION_CHANNELS } from './family-guests.js';
import { orNull } from './nullable.js';
import { OCCASION_KINDS, OCCASION_SETTINGS } from './occasion-kinds.js';
import { placeSchema } from './places.js';

/**
 * Invitations that reach a guest wherever they are (ADR 0015). The family sends a function's
 * invitations, and Mela delivers each household's own link by the best way it has: a push and the
 * guest's own Invitations when a Mela account has proved the household's mobile or address, else
 * an email, else a text where the function's organisation texts. The family can also share the
 * function's public invitation to any chat, group or post.
 */

/** The most households sent at once; a longer list is every household not yet sent. */
export const MAX_INVITATIONS_SENT_AT_ONCE = 600;

/** Which households to send: those named, or, with none named, every one not sent yet. */
export const sendInvitationsSchema = z.strictObject({
  householdIds: z.array(z.uuid()).min(1).max(MAX_INVITATIONS_SENT_AT_ONCE).optional(),
});

export type SendInvitations = z.infer<typeof sendInvitationsSchema>;

/**
 * How many are on their way, and how many Mela has no way to reach (no mobile, no address), whose
 * links the family shares itself. Delivery happens in the background; each household then says
 * how it was sent.
 */
export const sentInvitationsSchema = z.object({ queued: z.int(), unreachable: z.int() });

export type SentInvitations = z.infer<typeof sentInvitationsSchema>;

/**
 * When an app reads the guest list again after a send, so each household soon says how it was
 * sent: the worker takes the outbox every five seconds, then delivers.
 */
export const DELIVERY_CHECKS_MS = [4_000, 9_000, 16_000] as const;

/** A function as its invitation shows it, to a guest or to anyone with the public link. */
export const invitedFunctionSchema = z.object({
  /** The function's own title, or the family's name at a palace; blank when it has neither. */
  name: z.string(),
  kind: z.enum(OCCASION_KINDS),
  date: orNull(calendarDateSchema),
  setting: z.enum(OCCASION_SETTINGS),
  /** Where a function at home is; null at a venue or before it's decided. */
  place: orNull(placeSchema),
  /** The palace's name for a palace's function; null otherwise. */
  venueName: orNull(z.string()),
});

export type InvitedFunction = z.infer<typeof invitedFunctionSchema>;

/** One invitation in a guest's own Invitations, which opens their household's own link. */
export const accountInvitationSchema = z.object({
  householdId: z.uuid(),
  /** The household's own link, its key after the `#`, as the family would have sent it. */
  link: z.string(),
  /** The key alone, for the app, which opens the invitation without the storefront. */
  token: z.string(),
  householdName: z.string(),
  invited: z.int(),
  /** How many they said are coming; null until they answer. */
  rsvp: orNull(z.int()),
  function: invitedFunctionSchema,
  /** When Mela sent it, or null when the family only shared it. */
  sentAt: orNull(z.iso.datetime()),
  sentVia: orNull(z.enum(INVITATION_CHANNELS)),
});

export type AccountInvitation = z.infer<typeof accountInvitationSchema>;

/** Every invitation sent to one of the account's proved mobiles or addresses, the soonest first. */
export const accountInvitationListSchema = z.object({
  invitations: z.array(accountInvitationSchema),
});

export type AccountInvitationList = z.infer<typeof accountInvitationListSchema>;

/** A function's public invitation, which anyone with it may open: shared to chats and posts. */
export const inviteLinkSchema = z.object({ url: z.string(), code: z.string() });

export type InviteLink = z.infer<typeof inviteLinkSchema>;

/** What the public invitation shows: the function, never its guests, people or money. */
export const publicInvitationSchema = z.object({
  function: invitedFunctionSchema,
  /** Whether it's still to come; a cancelled or finished one says so instead of inviting. */
  status: z.enum(['PLANNING', 'DONE', 'CANCELLED']),
});

export type PublicInvitation = z.infer<typeof publicInvitationSchema>;
