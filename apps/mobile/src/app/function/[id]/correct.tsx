import { Text } from '@mela/native/text';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { GiftForm } from '../../../features/gifts/gift-form';
import { applyGiftOps, correctionOps } from '../../../features/gifts/ledger-actions';
import { familyKeys, giftLedgerQuery } from '../../../shared/family/family-api';
import { FunctionSheet, type FunctionPageProps } from '../../../shared/family/with-function';
import { useProblemWords } from '../../../shared/problem-words';

type CorrectProps = FunctionPageProps & { entryKey: string };

function Correct({ proof, bookingId, entryKey }: CorrectProps) {
  const t = useTranslations('gifts.ledger');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const ledger = useQuery(giftLedgerQuery(proof, bookingId));
  const entry = ledger.data?.entries.find(({ key }) => key === entryKey);

  if (entry === undefined) {
    return null;
  }

  return (
    <View className="gap-4">
      <Text className="text-sm text-muted">{t('correctHint')}</Text>
      <GiftForm
        initial={entry}
        onSubmit={async (fields) => {
          const result = await applyGiftOps({ proof, bookingId }, correctionOps(entry, fields));

          if (!result.ok) {
            toast.show({ variant: 'danger', label: problemWords(result) });
            return;
          }

          await queryClient.invalidateQueries({
            queryKey: familyKeys.ledger(proof.phone, bookingId),
          });
          toast.show({ variant: 'success', label: t('corrected', { giver: fields.giver }) });
          router.back();
        }}
        submitLabel={t('saveCorrection')}
      />
    </View>
  );
}

/** Correcting a gift in the ledger: the old entry struck out, this one written (decision 953). */
export default function CorrectRoute() {
  const t = useTranslations('gifts.ledger');
  const { key } = useLocalSearchParams<{ key: string }>();

  return (
    <FunctionSheet title={t('correct')}>
      {(args) => <Correct {...args} entryKey={key} />}
    </FunctionSheet>
  );
}
