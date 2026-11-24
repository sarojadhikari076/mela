import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { IssuesScreen } from '../features/issues/issues-screen';
import { useIssueList } from '../features/issues/use-issue-list';
import { HeaderActions } from '../shared/header-actions';

/**
 * An event › Issues (decision 1023): the Issues tab's inbox narrowed to this event, as the
 * dashboard's event page lists them, and logging one here starts at this event, from the "+" in the
 * page's bar (decision 1080).
 */
export default function EventIssuesRoute() {
  const t = useTranslations('issues');
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const list = useIssueList(eventId);

  return (
    <>
      <Stack.Screen options={{ title: t('tab') }} />
      <HeaderActions
        primary={{
          label: t('logAction'),
          icon: 'add',
          onPress: () => {
            router.push({ pathname: '/issue-log', params: { eventId } });
          },
        }}
      />
      <IssuesScreen {...list} header={null} />
    </>
  );
}
