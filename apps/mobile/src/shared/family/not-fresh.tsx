import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { EmptyState } from '@mela/native/ui/empty-state';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

type NotFreshProps = { next: string };

/**
 * The gifts ask for a code typed in the last day (decision 955), not one a phone has carried all
 * week: a new code to the same number, then back to the page.
 */
export function NotFresh({ next }: NotFreshProps) {
  const t = useTranslations('gifts.ledger');
  const router = useRouter();

  return (
    <Screen edges={BELOW_HEADER}>
      <View className="flex-1 justify-center px-5">
        <EmptyState
          action={{
            label: t('freshAction'),
            icon: 'message',
            onPress: () => {
              router.push({ pathname: '/function-gate', params: { next } });
            },
          }}
          description={t('freshIntro')}
          icon="lock"
          title={t('gateTitle')}
        />
      </View>
    </Screen>
  );
}
