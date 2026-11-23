import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Share } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { receiptQuery } from '../../features/receipt/receipt-query';
import { ReceiptScreen } from '../../features/receipt/receipt-screen';
import { WEB_URL } from '../../lib/config';
import { failureOf } from '../../shared/family/family-api';

/** A venue's receipt, by the key its link or the family's page handed over. */
export default function ReceiptRoute() {
  const { id, token = '' } = useLocalSearchParams<{ id: string; token?: string }>();
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const t = useTranslations('receipt');
  const receipt = useQuery(receiptQuery(id, token, language));
  const isRefused = token === '' || (receipt.isError && failureOf(receipt.error) !== 'unreachable');

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ReceiptScreen
        onRetry={() => {
          void receipt.refetch();
        }}
        onShare={() => {
          void Share.share({
            message: t('shareText', {
              link: `${WEB_URL}/${language}/receipts/${id}#${token}`,
            }),
          });
        }}
        problem={isRefused ? 'refused' : receipt.isError ? 'unreachable' : null}
        receipt={receipt.data}
      />
    </>
  );
}
