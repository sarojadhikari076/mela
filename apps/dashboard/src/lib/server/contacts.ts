import { getApiClient, getMyContact, listMyAddressBook } from '@mela/api-client';
import { contactDetailSchema, contactListSchema } from '@mela/contracts';

import { getCookie } from './request-cookie';

/** The households the account keeps to invite, and its tags (decision 1126). */
export async function getContacts() {
  return contactListSchema.parse(await listMyAddressBook(getApiClient(), await getCookie()));
}

/** One contact, with what it was invited to; null for one that isn't the account's. */
export async function getContact(contactId: string) {
  const detail = await getMyContact(getApiClient(), await getCookie(), contactId);

  return detail && contactDetailSchema.parse(detail);
}
