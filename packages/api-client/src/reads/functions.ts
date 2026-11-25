import { required, signedIn, unlessMissing, type ApiClient } from '../client.js';
import {
  accountControllerListContacts,
  familyControllerView,
  occasionsControllerList,
  occasionsControllerRead,
} from '../generated/sdk.gen.js';
import type {
  AccountContactListDtoOutput,
  FamilyBookingDtoOutput,
  OccasionDtoOutput,
  OccasionListDtoOutput,
} from '../generated/types.gen.js';

/**
 * The functions a signed-in account reaches through the mobiles it proved, for Mine (ADR 0014,
 * decision 1124): what it plans and what it was made a co-host of, palace bookings' included.
 */
export async function getMyFunctions(
  client: ApiClient,
  cookie: string,
): Promise<OccasionListDtoOutput> {
  return required('your functions', await occasionsControllerList(signedIn(client, cookie)));
}

/** One function, or null when none of the account's mobiles is on it. */
export async function getMyFunction(
  client: ApiClient,
  cookie: string,
  occasionId: string,
): Promise<OccasionDtoOutput | null> {
  return unlessMissing(
    'the function',
    await occasionsControllerRead({ ...signedIn(client, cookie), path: { occasionId } }),
  );
}

/** A palace booking's family page, by the function's id, which is the booking's (decision 1112). */
export async function getMyBookingPage(
  client: ApiClient,
  cookie: string,
  bookingId: string,
): Promise<FamilyBookingDtoOutput | null> {
  return unlessMissing(
    'the booking',
    await familyControllerView({ ...signedIn(client, cookie), path: { bookingId } }),
  );
}

/** The addresses and mobiles the account proved (ADR 0012), which reach its functions. */
export async function listMyContacts(
  client: ApiClient,
  cookie: string,
): Promise<AccountContactListDtoOutput> {
  return required('your contacts', await accountControllerListContacts(signedIn(client, cookie)));
}
