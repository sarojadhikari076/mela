import {
  getApiClient,
  getMyBookingPage,
  getMyFunction,
  getMyFunctions,
  listMyContacts,
} from '@mela/api-client';
import {
  accountContactListSchema,
  familyBookingSchema,
  occasionListSchema,
  occasionSchema,
} from '@mela/contracts';
import { cache } from 'react';

import { getCookie } from './request-cookie';

/** The account's functions, through the mobiles it proved (decision 1124), once a request. */
export const getFunctions = cache(async () =>
  occasionListSchema.parse(await getMyFunctions(getApiClient(), await getCookie())),
);

/** One function, read once a request: its layout, its tab and its crumb all ask. */
export const getFunction = cache(async (occasionId: string) => {
  const occasion = await getMyFunction(getApiClient(), await getCookie(), occasionId);

  return occasion && occasionSchema.parse(occasion);
});

/** A palace booking's family page, by its function's id, or null where the account isn't on it. */
export const getBookingPage = cache(async (bookingId: string) => {
  const page = await getMyBookingPage(getApiClient(), await getCookie(), bookingId);

  return page && familyBookingSchema.parse(page);
});

/** The mobiles the account proved, which a function's host must be keyed by (decision 1124). */
export async function getMyMobiles(): Promise<string[]> {
  const { items } = accountContactListSchema.parse(
    await listMyContacts(getApiClient(), await getCookie()),
  );

  return items.filter(({ kind }) => kind === 'PHONE').map(({ value }) => value);
}
