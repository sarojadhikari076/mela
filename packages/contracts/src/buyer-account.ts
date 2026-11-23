import { z } from 'zod';

import {
  requestTicketLookupSchema,
  ticketLookupResultSchema,
  verifyTicketLookupSchema,
} from './ticket-lookup.js';

/**
 * What a buyer account proves it owns (ADR 0012, decision 1033): an email address, or a mobile it
 * typed a texted code from. An account reaches the orders placed with them, and the family pages
 * its mobiles open, and nothing a contact merely typed on an order reaches (decision 455).
 */
export const BUYER_CONTACT_KINDS = ['EMAIL', 'PHONE'] as const;

export type BuyerContactKind = (typeof BUYER_CONTACT_KINDS)[number];

export const accountContactSchema = z.object({
  /** Null for the address the account signs in with, which goes only with the account. */
  id: z.uuid().nullable(),
  kind: z.enum(BUYER_CONTACT_KINDS),
  /** An address in lower case, or a mobile in E.164. */
  value: z.string(),
  provedAt: z.iso.datetime().nullable(),
});

export const accountContactListSchema = z.object({ items: z.array(accountContactSchema) });

/** Asks for a code to the address or the mobile, as Find my tickets does. */
export const requestAccountContactSchema = requestTicketLookupSchema;

/** The code, which proves the contact and adds it to the account. */
export const verifyAccountContactSchema = verifyTicketLookupSchema;

/** Every order on the account's proved contacts, each with the token that opens it. */
export const accountOrdersSchema = ticketLookupResultSchema;

/**
 * A family session for each proved mobile a palace booking knows, so My functions opens the family
 * pages with no code of their own (decision 923).
 */
export const accountFamilySessionsSchema = z.object({
  items: z.array(
    z.object({
      /** The mobile, in E.164. */
      phone: z.string(),
      token: z.string(),
      expiresAt: z.iso.datetime(),
    }),
  ),
});

export type AccountContact = z.infer<typeof accountContactSchema>;
export type AccountContactList = z.infer<typeof accountContactListSchema>;
export type RequestAccountContact = z.infer<typeof requestAccountContactSchema>;
export type VerifyAccountContact = z.infer<typeof verifyAccountContactSchema>;
export type AccountOrders = z.infer<typeof accountOrdersSchema>;
export type AccountFamilySessions = z.infer<typeof accountFamilySessionsSchema>;
