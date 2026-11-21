import { roleCan } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Spinner } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FunctionSheetScreen } from '../../features/functions/function-sheet-screen';
import { functionSheetQuery } from '../../features/functions/functions-query';
import { useSheetPdf } from '../../features/functions/use-sheet-pdf';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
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
      {sheet.data ? (
        <FunctionSheetScreen
          canOpenBooking={canOpenBooking}
          isPrinting={pdf.isBusy}
          isRefreshing={pull.isRefreshing}
          notices={<OfflineNotice updatedAt={sheet.dataUpdatedAt} />}
          onCall={(phone) => {
            void openURL(`tel:${phone}`);
          }}
          onOpenBooking={() => {
            router.push({ pathname: '/booking/[id]', params: { id: bookingId } });
          }}
          onPrint={() => void pdf.print()}
          onRefresh={pull.onRefresh}
          onShare={() => void pdf.share()}
          sheet={sheet.data}
        />
      ) : (
        <View className="flex-1 items-center justify-center gap-3 p-6">
          {sheet.isError ? (
            <>
              <Text className="text-base text-foreground">{t('failed')}</Text>
              <Button onPress={() => void sheet.refetch()} variant="secondary">
                {t('retry')}
              </Button>
            </>
          ) : (
            <Spinner />
          )}
        </View>
      )}
    </>
  );
}
