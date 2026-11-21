import { NATIVE_APP_HEADER, nativeAppHeader } from '@mela/contracts';
import { Directory, File, Paths } from 'expo-file-system';
import { printAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';
import { useToast } from 'heroui-native';
import { useState } from 'react';

import { API_URL } from '../lib/config';

import { auth, IDENTITY } from './session';

type PdfRequest = {
  /** The API's path, from `/v1`. */
  path: string;
  /** The phone's cache folder it goes in, and its name there, as a share names it. */
  folder: string;
  fileName: string;
  /** Anything the API asks for besides the account's session, such as an order's token. */
  headers?: Record<string, string>;
};

/** A PDF from the API, fetched as the signed-in account into the phone's cache. */
async function downloadPdf({ path, folder, fileName, headers }: PdfRequest): Promise<File> {
  const directory = new Directory(Paths.cache, folder);

  directory.create({ idempotent: true, intermediates: true });

  const cookie = await auth.getCookie();

  return File.downloadFileAsync(`${API_URL}${path}`, new File(directory, fileName), {
    headers: { ...headers, cookie, [NATIVE_APP_HEADER]: nativeAppHeader(IDENTITY) },
    idempotent: true,
  });
}

/**
 * A PDF printed through the phone's own printing (AirPrint, or Android's print service), or shared,
 * such as into WhatsApp (decision 1000). It's fetched as it's asked for; one that can't be says so
 * in `failed`, and closing the printer or the share sheet is no fault.
 */
export function usePdfActions(failed: string) {
  const { toast } = useToast();
  const [isBusy, setIsBusy] = useState(false);

  async function withPdf(request: PdfRequest, handOn: (file: File) => Promise<unknown>) {
    setIsBusy(true);

    const file = await downloadPdf(request).catch(() => null);

    setIsBusy(false);

    if (file === null) {
      toast.show({ variant: 'danger', label: failed });
      return;
    }

    await handOn(file).catch(() => undefined);
  }

  return {
    isBusy,
    print: (request: PdfRequest) => withPdf(request, (file) => printAsync({ uri: file.uri })),
    share: (request: PdfRequest) =>
      withPdf(request, (file) =>
        shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' }),
      ),
  };
}
