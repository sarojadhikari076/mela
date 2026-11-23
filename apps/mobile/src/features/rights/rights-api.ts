import {
  accountDataControllerDelete,
  accountDataControllerExportFor,
  accountDataControllerRequestDeletion,
  attempt,
} from '@mela/api-client';
import { accountDataExportSchema, accountDeletionSchema, type Language } from '@mela/contracts';
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

import { api } from '../../shared/session';

/**
 * The account's own copy of everything Mela holds about it (doc 09's right of access, decision
 * 1048), written to the phone's cache as the JSON file the storefront's My data downloads and
 * handed to the share sheet, into Files or an email. It goes nowhere else, and a new copy
 * replaces the last.
 */
export async function shareMyData(fileName: string): Promise<boolean> {
  const result = await attempt(() => accountDataControllerExportFor({ client: api }));

  if (!result.ok) {
    return false;
  }

  const copy = accountDataExportSchema.parse(result.data);
  const folder = new Directory(Paths.cache, 'my-data');

  folder.create({ idempotent: true, intermediates: true });

  const file = new File(folder, `${fileName}-${copy.requestedAt.slice(0, 10)}.json`);

  file.create({ overwrite: true });
  await file.write(JSON.stringify(copy, null, 2));
  await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' }).catch(
    () => undefined,
  );

  return true;
}

/** The code that closes the account, to what it signs in with, in the app's language. */
export function askForDeletionCode(language: Language) {
  return attempt(() => accountDataControllerRequestDeletion({ client: api, body: { language } }));
}

/** Irreversible: the account goes, and what its contacts reach keeps only what the money needs. */
export function deleteAccount(code: string) {
  return attempt(async () => {
    const result = await accountDataControllerDelete({ client: api, body: { code } });

    return { ...result, data: result.data && accountDeletionSchema.parse(result.data) };
  });
}
