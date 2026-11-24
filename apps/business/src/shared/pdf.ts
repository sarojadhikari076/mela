import { downloadFromApi, type ApiFileRequest } from '@mela/native/files';
import { useToast } from '@mela/native/toast';
import { Directory, File, Paths } from 'expo-file-system';
import { printAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';
import { useState } from 'react';

import { API_URL } from '../lib/config';

import { auth, IDENTITY } from './session';

type PdfRequest = ApiFileRequest;

/** A file from the API, a PDF or a CSV, fetched as the signed-in account into the phone's cache. */
function downloadPdf(request: PdfRequest): Promise<File> {
  return downloadFromApi(
    { baseUrl: API_URL, client: IDENTITY, cookie: () => auth.getCookie() },
    request,
  );
}

/** Fetches a file the API makes as it's asked for, saying so in `failed` when it can't be. */
function useFileFetch(failed: string) {
  const { toast } = useToast();
  const [isBusy, setIsBusy] = useState(false);

  async function withFile(request: PdfRequest, handOn: (file: File) => Promise<unknown>) {
    setIsBusy(true);

    const file = await downloadPdf(request).catch(() => null);

    setIsBusy(false);

    if (file === null) {
      toast.show({ variant: 'danger', label: failed });
      return;
    }

    // Closing the printer or the share sheet is no fault.
    await handOn(file).catch(() => undefined);
  }

  return { isBusy, withFile };
}

/**
 * A PDF printed through the phone's own printing (AirPrint, or Android's print service), or shared,
 * such as into WhatsApp (decision 1000). It's fetched as it's asked for; one that can't be says so
 * in `failed`, and closing the printer or the share sheet is no fault.
 */
export function usePdfActions(failed: string) {
  const { isBusy, withFile } = useFileFetch(failed);

  return {
    isBusy,
    print: (request: PdfRequest) => withFile(request, (file) => printAsync({ uri: file.uri })),
    share: (request: PdfRequest) =>
      withFile(request, (file) =>
        shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' }),
      ),
  };
}

/**
 * A spreadsheet the API makes, such as a statement or a tax report, shared as a CSV into Files,
 * Numbers or an email to the accountant (decision 1014), as the dashboard downloads it.
 */
export function useCsvShare(failed: string) {
  const { isBusy, withFile } = useFileFetch(failed);

  return {
    isBusy,
    share: (request: PdfRequest) =>
      withFile(request, (file) =>
        shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' }),
      ),
  };
}

type TextFile = { folder: string; fileName: string };

/**
 * A CSV already in hand, such as the bank's payout file the API makes as it's asked for (decision
 * 1029), written to the phone's cache and handed to the share sheet; closing it is no fault.
 */
export async function shareCsvText(text: string, { folder, fileName }: TextFile): Promise<void> {
  const directory = new Directory(Paths.cache, folder);

  directory.create({ idempotent: true, intermediates: true });

  const file = new File(directory, fileName);

  file.create({ overwrite: true });
  await file.write(text);
  await shareAsync(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
  }).catch(() => undefined);
}
