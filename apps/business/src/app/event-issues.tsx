import { Icon } from '@mela/native/ui/icon';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { IssuesScreen } from '../features/issues/issues-screen';
import { useIssueList } from '../features/issues/use-issue-list';

/**
 * An event › Issues (decision 1023): the Issues tab's inbox narrowed to this event, as the
 * dashboard's event page lists them, and logging one here starts at this event.
 */
export default function EventIssuesRoute() {
  const t = useTranslations('issues');
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const list = useIssueList(eventId);

  return (
    <>
      <Stack.Screen options={{ title: t('tab') }} />
      <IssuesScreen
        {...list}
        header={
          <Button
            onPress={() => {
              router.push({ pathname: '/issue-log', params: { eventId } });
            }}
            variant="secondary"
          >
            <Icon name="add" size={17} tone="accent-soft-foreground" />
            <Button.Label>{t('logAction')}</Button.Label>
          </Button>
        }
      />
    </>
  );
}
