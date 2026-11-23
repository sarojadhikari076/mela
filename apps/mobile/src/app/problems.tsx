import { usePull } from '@mela/native/pull';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { RefreshControl } from 'react-native';
import { useTranslations } from 'use-intl';

import { accountIssuesQuery } from '../features/help/help-api';
import { ProblemsScreen } from '../features/help/problems-screen';
import { useCurrentSession } from '../shared/session';

/** Account › Problems you reported: the account's reports, each opening its thread (1049). */
export default function ProblemsRoute() {
  const t = useTranslations('help');
  const router = useRouter();
  const { isSignedIn } = useCurrentSession();
  const problems = useQuery({ ...accountIssuesQuery, enabled: isSignedIn });
  const pull = usePull(problems.refetch);

  return (
    <>
      <Stack.Screen options={{ title: t('problemsTitle') }} />
      <ProblemsScreen
        isUnreachable={problems.isError}
        onOpen={({ reference, token }) => {
          router.push({ pathname: '/problem/[reference]', params: { reference, token } });
        }}
        onRetry={() => void problems.refetch()}
        problems={problems.data}
        refreshControl={
          <RefreshControl onRefresh={pull.onRefresh} refreshing={pull.isRefreshing} />
        }
      />
    </>
  );
}
