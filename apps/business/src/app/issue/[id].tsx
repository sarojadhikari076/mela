import { attempt, issuesControllerAddMessage, issuesControllerUpdate } from '@mela/api-client';
import { roleCan, type IssueDetail } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { IssueScreen } from '../../features/issues/issue-screen';
import { assigneesQuery, issueQuery, issuesKey } from '../../features/issues/issues-query';
import { homeKey } from '../../shared/home-key';
import { useActiveOrganisation } from '../../shared/organisations';
import { useProblem } from '../../shared/problem';
import { RunningPage } from '../../shared/running-page';
import { api } from '../../shared/session';

/** The issue changed since it was read: the API answers 412 (doc 08's If-Match). */
const CHANGED_ELSEWHERE = 412;

type Change = {
  status?: IssueDetail['status'];
  priority?: IssueDetail['priority'];
  assigneeId?: string | null;
};

type LoadedIssueProps = {
  organizationId: string;
  issue: IssueDetail;
  canWrite: boolean;
  timeZone: string;
};

function LoadedIssue({ organizationId, issue, canWrite, timeZone }: LoadedIssueProps) {
  const t = useTranslations('issues');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const [isBusy, setIsBusy] = useState(false);
  const assignees = useQuery({ ...assigneesQuery(organizationId, issue.id), enabled: canWrite });
  const path = { orgId: organizationId, issueId: issue.id };
  const readAgain = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: issuesKey(organizationId) }),
      queryClient.invalidateQueries({ queryKey: homeKey(organizationId) }),
    ]);

  async function change(body: Change) {
    setIsBusy(true);
    const result = await attempt(() =>
      issuesControllerUpdate({
        client: api,
        path,
        headers: { 'If-Match': String(issue.version) },
        body,
      }),
    );

    setIsBusy(false);

    if (!result.ok) {
      toast.show({
        variant: 'danger',
        label: result.status === CHANGED_ELSEWHERE ? t('triage.conflict') : sayProblem(result),
      });
      return;
    }

    await readAgain();
    toast.show({ variant: 'success', label: t('changed') });
  }

  return (
    <IssueScreen
      assignees={assignees.data}
      canWrite={canWrite}
      isBusy={isBusy}
      issue={issue}
      onAssign={(assigneeId) => void change({ assigneeId })}
      onSend={async (body, isInternal) => {
        const result = await attempt(() =>
          issuesControllerAddMessage({ client: api, path, body: { body, isInternal } }),
        );

        if (!result.ok) {
          return sayProblem(result);
        }

        await readAgain();
        toast.show({
          variant: 'success',
          label: isInternal
            ? t('thread.noteAdded')
            : t('thread.replied', { name: issue.reporterName }),
        });

        return null;
      }}
      onStatus={(status) => void change({ status })}
      onUrgent={(isUrgent) => void change({ priority: isUrgent ? 'URGENT' : 'NORMAL' })}
      timeZone={timeZone}
    />
  );
}

/** One issue, from the Issues tab (doc 23's M5); its rows' shape until it's read, or why not. */
export default function IssueRoute() {
  const t = useTranslations('issues');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const issue = useQuery({
    ...issueQuery(organisation?.id ?? '', id),
    enabled: organisation !== null,
  });
  const pull = usePull(issue.refetch);

  if (!organisation) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: issue.data?.reference ?? '' }} />
      {issue.data ? (
        <LoadedIssue
          canWrite={roleCan(organisation.role, 'write', 'Issue')}
          issue={issue.data}
          organizationId={organisation.id}
          timeZone={organisation.timeZone}
        />
      ) : (
        <RunningPage
          failed={issue.isError}
          isLoaded={false}
          isRefreshing={pull.isRefreshing}
          onRefresh={pull.onRefresh}
          onRetry={() => {
            void issue.refetch();
          }}
          words={{ failed: t('notFoundApp'), retry: t('retry') }}
        >
          {null}
        </RunningPage>
      )}
    </>
  );
}
