import { usePull } from '@mela/native/pull';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { RefreshControl } from 'react-native';
import { useTranslations } from 'use-intl';

import {
  accountIssuesQuery,
  replyToReport,
  reporterIssueQuery,
  ReportRefused,
} from '../../features/help/help-api';
import { ProblemScreen } from '../../features/help/problem-screen';
import { LinkPageState, type LinkProblem } from '../../shared/page-frame';
import { useProblemWords } from '../../shared/problem-words';
import { useCurrentSession } from '../../shared/session';

type LookArgs = { isRefused: boolean; isError: boolean; hasToken: boolean; isLooking: boolean };

/** Why the thread isn't showing: its token refused or never found, no answer, or still asking. */
function problemOf({ isRefused, isError, hasToken, isLooking }: LookArgs): LinkProblem {
  if (isRefused || (!hasToken && !isLooking)) {
    return 'refused';
  }

  return isError ? 'unreachable' : null;
}

/**
 * A problem's thread (doc 23's B6), opened by the token the report, the account's list, its push
 * or its emailed link carries. A push names the report alone, so the account's list finds its
 * token (decision 1050).
 */
export default function ProblemRoute() {
  const t = useTranslations('help');
  const queryClient = useQueryClient();
  const words = useProblemWords();
  const { reference, token: given } = useLocalSearchParams<{
    reference: string;
    token?: string;
  }>();
  const { isSignedIn } = useCurrentSession();
  const mine = useQuery({ ...accountIssuesQuery, enabled: isSignedIn && !given });
  const token = given ?? mine.data?.find((each) => each.reference === reference)?.token ?? '';
  const issue = useQuery(reporterIssueQuery(reference, token));
  const pull = usePull(issue.refetch);
  const isLooking = !given && isSignedIn && mine.isPending;

  if (!issue.data) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <LinkPageState
          icon="issue"
          onRetry={() => void issue.refetch()}
          problem={problemOf({
            isRefused: issue.error instanceof ReportRefused,
            isError: issue.isError,
            hasToken: token !== '',
            isLooking,
          })}
          refusedHint={t('cantOpenHint')}
          refusedTitle={t('cantOpenTitle')}
          unreachableTitle={t('unreachable')}
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ProblemScreen
        issue={issue.data}
        onReply={async (body) => {
          const sent = await replyToReport(reference, token, body);

          if (!sent.ok || !sent.data) {
            return sent.ok ? t('unreachable') : words(sent);
          }

          queryClient.setQueryData(reporterIssueQuery(reference, token).queryKey, sent.data);
          await queryClient.invalidateQueries({ queryKey: accountIssuesQuery.queryKey });

          return null;
        }}
        refreshControl={
          <RefreshControl onRefresh={pull.onRefresh} refreshing={pull.isRefreshing} />
        }
      />
    </>
  );
}
