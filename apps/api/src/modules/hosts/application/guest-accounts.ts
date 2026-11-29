import type { LookupContact } from '@mela/contracts';

/** A household's invitation as it lands in a guest's own Mela: what a tap on its push opens. */
export type InvitationForAccounts = {
  householdId: string;
  /** The key of the household's own link, which opens it in Mela without the storefront. */
  token: string;
  /** The function's own name, blank when it has none. */
  functionName: string;
};

/**
 * The Mela accounts a household's mobile or address reaches (ADR 0015): its invitation is theirs
 * to open in their own Invitations, and each is pushed it, unless they switched that push off. A
 * port `buyers` provides, which knows which accounts reach which contacts; `hosts` can't import
 * it, as it imports this module.
 */
export abstract class GuestAccounts {
  /** Pushes the invitation to every account reaching one of these contacts; whether any does. */
  abstract invite(
    contacts: readonly LookupContact[],
    invitation: InvitationForAccounts,
  ): Promise<boolean>;

  /**
   * Which of these mobiles and addresses, each as given, a Mela account reaches, read and nothing
   * sent: what "Send invitations" counts as on its way before the worker delivers it.
   */
  abstract reached(contacts: readonly LookupContact[]): Promise<ReadonlySet<string>>;
}
