import {
  attempt,
  contactsControllerAdd,
  contactsControllerChange,
  contactsControllerImport,
  contactsControllerList,
  contactsControllerRemove,
  occasionGuestsControllerInviteContacts,
  occasionGuestsControllerKeepAsContacts,
} from '@mela/api-client';
import {
  contactListSchema,
  contactSchema,
  importedContactsSchema,
  invitedContactsSchema,
  keptContactsSchema,
  type ContactInput,
  type ImportContacts,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { read, retryUnlessRefused } from './family/family-api';
import { api } from './session';

/**
 * The account's address book (decision 1126, ADR 0015): each household it keeps, with its mobile,
 * its address and its tags. Not the account's own proved mobiles and addresses, which Account
 * lists as its own.
 */
export const addressBookQuery = queryOptions({
  queryKey: ['account', 'address-book'],
  queryFn: () =>
    read(() => attempt(() => contactsControllerList({ client: api })), contactListSchema),
  retry: retryUnlessRefused,
});

/** Keeps a new contact; the API's refusal as it answered, for the form to say. */
export async function addContact(body: ContactInput) {
  const result = await attempt(() => contactsControllerAdd({ client: api, body }));

  return result.ok ? ({ ok: true, contact: contactSchema.parse(result.data) } as const) : result;
}

/** Changes a contact; no invitation it was sent changes with it (decision 1126). */
export async function changeContact(contactId: string, body: ContactInput) {
  const result = await attempt(() =>
    contactsControllerChange({ client: api, path: { contactId }, body }),
  );

  return result.ok ? ({ ok: true, contact: contactSchema.parse(result.data) } as const) : result;
}

/**
 * Keeps the people picked from the phone's address book (ADR 0015): only they are sent, and any the
 * account keeps already, by mobile or address, are skipped. How many were added, or the refusal.
 */
export async function importContacts(body: ImportContacts) {
  const result = await attempt(() => contactsControllerImport({ client: api, body }));

  return result.ok ? ({ ok: true, ...importedContactsSchema.parse(result.data) } as const) : result;
}

export const removeContact = (contactId: string) =>
  attempt(() => contactsControllerRemove({ client: api, path: { contactId } }));

/**
 * Invites picked contacts to a function, each as a household copying its name, count, mobile and
 * address (decision 1126); a palace's function is the booking's id (decision 1112).
 */
export async function inviteContacts(occasionId: string, contactIds: string[]) {
  const result = await attempt(() =>
    occasionGuestsControllerInviteContacts({
      client: api,
      path: { occasionId },
      body: { contactIds },
    }),
  );

  return result.ok ? ({ ok: true, ...invitedContactsSchema.parse(result.data) } as const) : result;
}

/** Keeps a function's households as the account's contacts, for the next function. */
export async function keepAsContacts(occasionId: string) {
  const result = await attempt(() =>
    occasionGuestsControllerKeepAsContacts({ client: api, path: { occasionId } }),
  );

  return result.ok ? ({ ok: true, ...keptContactsSchema.parse(result.data) } as const) : result;
}
