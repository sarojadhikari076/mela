import { NATIVE_APP_HEADER, nativeAppHeader, type FunctionSheet } from '@mela/contracts';
import { Directory, File, Paths } from 'expo-file-system';
import { printAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';
import { useToast } from 'heroui-native';
import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { API_URL } from '../../lib/config';
import { auth, IDENTITY } from '../../shared/session';

import { sheetFileName } from './sheet-file-name';

/**
 * The function sheet's A4 kitchen copy (decision 680), which never carries money: fetched as the
 * signed-in account into the phone's cache, then printed through the phone's own printing (AirPrint
 * or Android's print service), or shared, as a PDF the kitchen can read in WhatsApp (decision 1000).
 * In the account's language, as the dashboard prints it.
 */
export function useSheetPdf(organizationId: string, sheet: FunctionSheet | undefined) {
  const bookingId = sheet?.bookingId ?? '';
  const t = useTranslations('functions');
  const language = useLocale();
  const { toast } = useToast();
  const [isBusy, setIsBusy] = useState(false);

  async function fetchPdf(): Promise<File> {
    const folder = new Directory(Paths.cache, 'function-sheets');

    folder.create({ idempotent: true, intermediates: true });

    const cookie = await auth.getCookie();

    return File.downloadFileAsync(
      `${API_URL}/v1/organizations/${organizationId}/venue/bookings/${bookingId}/function-sheet.pdf?language=${language}`,
      new File(folder, sheet ? sheetFileName(sheet) : `${bookingId}.pdf`),
      {
        headers: { cookie, [NATIVE_APP_HEADER]: nativeAppHeader(IDENTITY) },
        idempotent: true,
      },
    );
  }

  /** Fetches the sheet, then prints or shares it; closing the printer or share sheet is no fault. */
  async function withPdf(handOn: (file: File) => Promise<unknown>) {
    setIsBusy(true);

    const file = await fetchPdf().catch(() => null);

    setIsBusy(false);

    if (file === null) {
      toast.show({ variant: 'danger', label: t('printFailed') });
      return;
    }

    await handOn(file).catch(() => undefined);
  }

  return {
    isBusy,
    print: () => withPdf((file) => printAsync({ uri: file.uri })),
    share: () =>
      withPdf((file) =>
        shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' }),
      ),
  };
}
