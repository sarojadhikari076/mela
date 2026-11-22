import { roleCan } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { FunctionSheetScreen } from '../../features/functions/function-sheet-screen';
import { functionSheetQuery } from '../../features/functions/functions-query';
import { useSheetPdf } from '../../features/functions/use-sheet-pdf';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { RunningPage } from '../../shared/running-page';
import { usePull } from '../../shared/use-pull';

/**
 * One function's sheet, from the Functions tab or its booking (decision 1000). Kept on the phone,
 * so the sheet opens in the kitchen with no signal; printing it needs one.
 */
export default function FunctionSheetRoute() {
  const t = useTranslations('functions');
  const router = useRouter();
  const { id: bookingId } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const sheet = useQuery({
    ...functionSheetQuery(organizationId, bookingId),
    enabled: organisation !== null,
  });
  const pdf = useSheetPdf(organizationId, sheet.data);
  const pull = usePull(() => sheet.refetch());
  const canOpenBooking = organisation !== null && roleCan(organisation.role, 'read', 'Booking');

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <RunningPage
        failed={sheet.isError}
        isLoaded={sheet.data !== undefined}
        isRefreshing={pull.isRefreshing}
        onRefresh={pull.onRefresh}
        onRetry={() => void sheet.refetch()}
        words={{ failed: t('failed'), retry: t('retry') }}
      >
        {sheet.data && (
          <FunctionSheetScreen
            canOpenBooking={canOpenBooking}
            isPrinting={pdf.isBusy}
            notices={<OfflineNotice updatedAt={sheet.dataUpdatedAt} />}
            onCall={(phone) => {
              void openURL(`tel:${phone}`);
            }}
            onOpenBooking={() => {
              router.push({ pathname: '/booking/[id]', params: { id: bookingId } });
            }}
            onPrint={() => void pdf.print()}
            onShare={() => void pdf.share()}
            sheet={sheet.data}
          />
        )}
      </RunningPage>
    </>
  );
}
