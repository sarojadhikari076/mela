import { required, signedIn, type ApiClient } from '../client.js';
import { mySessionsControllerList } from '../generated/sdk.gen.js';
import type { SignedInDeviceListDtoOutput } from '../generated/types.gen.js';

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
