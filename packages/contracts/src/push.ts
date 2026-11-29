import { z } from 'zod';

import { rolesWith } from './ability.js';
import { LANGUAGES } from './languages.js';
import { NATIVE_APPS, NATIVE_PLATFORMS } from './native-apps.js';
import type { ProductLine } from './offers.js';
import type { OrganizationRole } from './organization.js';

/*
 * Push to the apps (doc 23's Push; decisions 977 and 1001). A push says what happened and where,
 * and never carries a code, an amount, a mobile number or an email address: the app fetches the
 * rest once it's opened, because a lock screen is the least private place Mela writes to.
 */

/** Expo's push token, as its SDK checks one: `ExponentPushToken[...]` or `ExpoPushToken[...]`. */
export const EXPO_PUSH_TOKEN = /^Expo(?:nent)?PushToken\[.+\]$/;

/**
 * One app on one phone, registered by a signed-in account's session, and gone with it at sign-out.
 * Registering again from the same session updates the token, language and when it was last seen.
 */
export const registerDeviceSchema = z.strictObject({
  app: z.enum(NATIVE_APPS),
  platform: z.enum(NATIVE_PLATFORMS),
  pushToken: z.string().max(200).regex(EXPO_PUSH_TOKEN),
  language: z.enum(LANGUAGES),
});

export const deviceSchema = z.object({ id: z.uuid() });

/** The pushes to a team a person can switch off for themselves, as emails are (decision 846). */
export const PUSH_KINDS = [
  'NEW_ENQUIRY',
  'PAYMENT_DUE',
  'MORNING_FUNCTIONS',
  'FIRST_SALE',
  'SOLD_OUT',
  'NEW_ISSUE',
] as const;

export type PushKind = (typeof PUSH_KINDS)[number];

/**
 * The pushes Mela sends buyers and families (doc 23's Push, decision 1050): their tickets ready, an
 * event tomorrow, an event moved or cancelled, a household's answer and a blessing waiting for the
 * host, the organiser's reply to a problem they reported, a function's tasks coming due for
 * whoever has them (decision 1116), and an invitation to someone's function (ADR 0015). Each can
 * be switched off.
 */
export const BUYER_PUSH_KINDS = [
  'TICKETS_READY',
  'EVENT_TOMORROW',
  'EVENT_CHANGED',
  'HOUSEHOLD_ANSWERED',
  'BLESSING_WAITING',
  'PROBLEM_REPLY',
  'PLAN_DUE',
  'INVITATION',
] as const;

export type BuyerPushKind = (typeof BUYER_PUSH_KINDS)[number];

/** Every push someone can switch off, in either app, as `user_preference.pushes_off` keeps them. */
export const ALL_PUSH_KINDS = [...PUSH_KINDS, ...BUYER_PUSH_KINDS] as const;

export type AnyPushKind = (typeof ALL_PUSH_KINDS)[number];

/**
 * Who is sent each one: the roles that can act on it. A new enquiry goes to those who write
 * bookings, a payment due to those who take money, the day's functions to everyone who works one.
 * An event's first sale goes to those who read its orders, a ticket selling out to those who
 * change its tickets, and a new issue to those who work issues (decision 1016). Of the roles
 * scoped to events, only people on that event hear about it.
 */
export const PUSH_RECIPIENTS: Record<PushKind, readonly OrganizationRole[]> = {
  NEW_ENQUIRY: rolesWith('write', 'Booking'),
  PAYMENT_DUE: rolesWith('write', 'Receipt'),
  MORNING_FUNCTIONS: rolesWith('read', 'FunctionSheet'),
  FIRST_SALE: rolesWith('read', 'Order'),
  SOLD_OUT: rolesWith('write', 'Inventory'),
  NEW_ISSUE: rolesWith('write', 'Issue'),
};

/**
 * The product line each push is about, so a palace that sells no tickets is never offered an
 * event's first sale, nor a ticket seller a venue's dues (decision 1016).
 */
export const PUSH_LINES: Record<PushKind, ProductLine> = {
  NEW_ENQUIRY: 'venue',
  PAYMENT_DUE: 'venue',
  MORNING_FUNCTIONS: 'venue',
  FIRST_SALE: 'tickets',
  SOLD_OUT: 'tickets',
  NEW_ISSUE: 'tickets',
};

/**
 * What a push carries for the app to act on when it's tapped: the account and organisation it's
 * for, since several accounts can be signed in on one phone, and the screen to open there, one of
 * the app's own paths, never a link out.
 */
export const pushDataSchema = z.object({
  userId: z.uuid(),
  organizationId: z.uuid(),
  path: z
    .string()
    .max(200)
    .regex(/^(?:\/[a-z0-9-]+)+$/i),
});

/** One of the apps' own screens, as a push or a link opens it: a path, never a link out. */
export const appPathSchema = pushDataSchema.shape.path;

/**
 * What a push to Mela carries (decision 1050): the account it's for, since a push sent before a
 * sign-out may arrive after another account signed in, and one of the app's own screens.
 */
export const buyerPushDataSchema = z.object({ userId: z.uuid(), path: appPathSchema });

export type RegisterDevice = z.infer<typeof registerDeviceSchema>;
export type DeviceView = z.infer<typeof deviceSchema>;
export type PushData = z.infer<typeof pushDataSchema>;
export type BuyerPushData = z.infer<typeof buyerPushDataSchema>;
