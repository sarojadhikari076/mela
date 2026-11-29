import type { InvitationChannel } from '@mela/contracts';

/** The household's own ways in: a mobile in E.164 and an address, each or none. */
export type InvitedContacts = { phone: string | null; email: string | null };

/** What else decides how a household can be sent its invitation. */
export type InvitationReach = {
  /** Whether a Mela account proved the household's mobile or address. */
  reachesAnAccount: boolean;
  /** Whether the function's organisation texts: a palace's, on its plan (decision 738). */
  texts: boolean;
};

/**
 * The way Mela sends a household its invitation (ADR 0015), best first: to the Mela accounts that
 * proved its mobile or address, which find it in their own Invitations; else by email; else by
 * text, where the function's organisation texts. Null where Mela has no way, and the family shares
 * the link itself. One rule for both sides, so what "Send invitations" counts as on its way is what
 * the worker delivers: a mobile alone at a function at home reaches only an account.
 */
export function invitationChannel(
  { phone, email }: InvitedContacts,
  { reachesAnAccount, texts }: InvitationReach,
): InvitationChannel | null {
  if (reachesAnAccount) {
    return 'APP';
  }

  if (email !== null) {
    return 'EMAIL';
  }

  return phone !== null && texts ? 'SMS' : null;
}
