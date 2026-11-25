import {
  attempt,
  contactsControllerList,
  occasionGuestsControllerInviteContacts,
  occasionGuestsControllerKeepAsContacts,
} from '@mela/api-client';
import { contactListSchema, invitedContactsSchema, keptContactsSchema } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../session';

import { read, retryUnlessRefused } from './family-api';

/**
 * The account's address book (decision 1126): each household it keeps, with its tags. Not the
 * account's own proved mobiles and addresses, which Account lists as its contacts.
 */
export const addressBookQuery = queryOptions({
  queryKey: ['account', 'address-book'],
  queryFn: () =>
    read(() => attempt(() => contactsControllerList({ client: api })), contactListSchema),
  retry: retryUnlessRefused,
});

/**
 * Invites picked contacts to a function, each as a household copying its name, count and mobile
 * (decision 1126); a palace's function is the booking's id (decision 1112). How many were invited,
 * and how many were already, or the API's refusal.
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
