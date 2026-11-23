import { NATIVE_APP_HEADER, nativeAppHeader, type NativeAppClient } from '@mela/contracts';
import { Directory, File, Paths } from 'expo-file-system';

export type ApiFileRequest = {
  /** The API's path, from `/v1`. */
  path: string;
  /** The phone's cache folder it goes in, and its name there, as a share names it. */
  folder: string;
  fileName: string;
  /** Anything the API asks for besides the session, such as an order's token. */
  headers?: Record<string, string>;
};

type ApiFileSource = {
  baseUrl: string;
  client: NativeAppClient;
  /** The session cookie Better Auth's Expo client keeps, or empty when signed out. */
  cookie: () => string | Promise<string>;
};

/**
 * A file the API makes, a PDF or a CSV, fetched into the phone's cache as the app names itself
 * (decision 975), with the session when there is one, ready to print or share.
 */
export async function downloadFromApi(
  { baseUrl, client, cookie }: ApiFileSource,
  { path, folder, fileName, headers }: ApiFileRequest,
): Promise<File> {
  const directory = new Directory(Paths.cache, folder);

  directory.create({ idempotent: true, intermediates: true });

  const session = await cookie();

  return File.downloadFileAsync(`${baseUrl}${path}`, new File(directory, fileName), {
    headers: {
      ...headers,
      ...(session ? { cookie: session } : {}),
      [NATIVE_APP_HEADER]: nativeAppHeader(client),
    },
    idempotent: true,
  });
}
