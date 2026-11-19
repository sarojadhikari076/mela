import { required, signedIn, type ApiClient } from '../client.js';
import { myPreferencesControllerRead, mySessionsControllerList } from '../generated/sdk.gen.js';
import type { PreferencesDtoOutput, SignedInDeviceListDtoOutput } from '../generated/types.gen.js';

/** Where the signed-in person is signed in, for Account › Security (decision 843). */
export async function listSignedInDevices(
  client: ApiClient,
  cookie: string,
): Promise<SignedInDeviceListDtoOutput> {
  return required(
    'your signed-in devices',
    await mySessionsControllerList(signedIn(client, cookie)),
  );
}

/** The signed-in person's own choices (decisions 845 and 846). */
export async function getMyPreferences(
  client: ApiClient,
  cookie: string,
): Promise<PreferencesDtoOutput> {
  return required('your preferences', await myPreferencesControllerRead(signedIn(client, cookie)));
}
