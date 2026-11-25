import type { ContactInvitation } from '@mela/contracts';

/**
 * The functions a contact was invited to (decision 1126), and the answers, among those the
 * account's mobiles are still on. A port `hosts` provides, which keeps the households; `contacts`
 * can't import it, as `hosts` imports this module to invite from contacts.
 */
export abstract class ContactHistory {
  abstract of(contactId: string, phones: readonly string[]): Promise<ContactInvitation[]>;
}
