import type { FunctionSheet } from '@mela/contracts';
import { useLocale, useTranslations } from 'use-intl';

import { usePdfActions } from '../../shared/pdf';

import { sheetFileName } from './sheet-file-name';

/**
 * The function sheet's A4 kitchen copy (decision 680), which never carries money: fetched as the
 * signed-in account, then printed through the phone's own printing or shared, as a PDF the
 * kitchen can read in WhatsApp (decision 1000). In the account's language, as the dashboard
 * prints it.
 */
export function useSheetPdf(organizationId: string, sheet: FunctionSheet | undefined) {
  const bookingId = sheet?.bookingId ?? '';
  const t = useTranslations('functions');
  const language = useLocale();
  const pdf = usePdfActions(t('printFailed'));
  const request = {
    path: `/v1/organizations/${organizationId}/venue/bookings/${bookingId}/function-sheet.pdf?language=${language}`,
    folder: 'function-sheets',
    fileName: sheet ? sheetFileName(sheet) : `${bookingId}.pdf`,
  };

  return {
    isBusy: pdf.isBusy,
    print: () => pdf.print(request),
    share: () => pdf.share(request),
  };
}
