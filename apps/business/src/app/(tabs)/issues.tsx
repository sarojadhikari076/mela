import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { IssuesScreen } from '../../features/issues/issues-screen';
import { useIssueList } from '../../features/issues/use-issue-list';
import { HeaderAction, TabHeader } from '../../shared/tab-header';

/** The Issues tab (doc 23's M5): the organisation's inbox, and logging something. */
export default function IssuesRoute() {
  const t = useTranslations('issues');
  const router = useRouter();
  const list = useIssueList();

  return (
    <IssuesScreen
      {...list}
      header={
        <TabHeader
          action={
            <HeaderAction
              icon="add"
              label={t('logAction')}
              onPress={() => {
                router.push('/issue-log');
              }}
            />
          }
          title={t('tab')}
        />
      }
    />
  );
}
