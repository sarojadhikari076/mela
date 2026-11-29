import { createHmac } from 'node:crypto';

import { storefrontPath } from '@mela/contracts';

import { sameBytes } from '#core/crypto/same-bytes.js';

/** 96 bits, as a quote's link carries: past guessing, and short enough for a text. */
const LINK_BYTES = 12;

function signature(householdId: string, secret: string): Buffer {
  return createHmac('sha256', secret)
    .update(`household-invite:${householdId}`)
    .digest()
    .subarray(0, LINK_BYTES);
}

/**
 * What opens a household's invitation (P2b, decision 927): signed rather than stored, so the family
 * can share the same link again, and in the link's fragment, so no server logs it. It opens that
 * one household's invitation and its answer, nothing of the family's page.
 */
export function signInvite(householdId: string, secret: string): string {
  return signature(householdId, secret).toString('base64url');
}

export function verifyInvite(householdId: string, key: string, secret: string): boolean {
  const given = Buffer.from(key, 'base64url');
  const expected = signature(householdId, secret);

  return sameBytes(given, expected);
}

/**
 * The household's own link: the storefront's Nepali page, as its guests read first, with its key
 * after the `#`. The same every time, so a link the family shared and one Mela sent agree.
 */
export function inviteLinkOf(webUrl: string, householdId: string, secret: string): string {
  return `${webUrl}${storefrontPath('ne', `/i/${householdId}`)}#${signInvite(householdId, secret)}`;
}
