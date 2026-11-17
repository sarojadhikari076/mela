import { getApiClient, getForwardBook as fetchForwardBook } from '@mela/api-client';
import { forwardBookSchema } from '@mela/contracts';

import { getCookie } from './request-cookie';

/** The venue's home (decision 679), or null for a role that may not read bookings (decision 671). */
export async function getForwardBook(organizationId: string) {
  const book = await fetchForwardBook(getApiClient(), await getCookie(), organizationId);

  return book && forwardBookSchema.parse(book);
}
