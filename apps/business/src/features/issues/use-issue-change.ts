import { attempt, issuesControllerUpdate } from '@mela/api-client';
import { roleCan, type IssueSummary, type OrganizationRole } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';

import { homeKey } from '../../shared/home-key';
import { useProblem } from '../../shared/problem';
import { api } from '../../shared/session';

import type { IssueChange } from './issue-moves';
import { issueQuery, issuesKey } from './issues-query';

/** The issue changed since it was read: the API answers 412 (doc 08's If-Match). */
const CHANGED_ELSEWHERE = 412;

/**
 * A change to an issue from its line in a list (decision 1082), as its own page makes one: the
 * issue is read first for its version, which the API wants with the change, then the inbox and
 * Home are read again and a toast says it was saved, or why not.
 */
export function useIssueChange(organisation: { id: string; role: OrganizationRole } | null) {
  const organizationId = organisation?.id ?? '';
  const t = useTranslations('issues');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  // Only a role that works issues may change one, as on the issue's own page.
  if (organisation === null || !roleCan(organisation.role, 'write', 'Issue')) {
    return undefined;
  }

  const send = async (issue: IssueSummary, body: IssueChange) => {
    const path = { orgId: organizationId, issueId: issue.id };
    let version: number;

    try {
      version = (await queryClient.query({ ...issueQuery(organizationId, issue.id), staleTime: 0 }))
        .version;
    } catch {
      toast.show({ variant: 'danger', label: t('notFoundApp') });
      return;
    }

    const result = await attempt(() =>
      issuesControllerUpdate({
        client: api,
        path,
        headers: { 'If-Match': String(version) },
        body,
      }),
    );

    if (!result.ok) {
      toast.show({
        variant: 'danger',
        label: result.status === CHANGED_ELSEWHERE ? t('triage.conflict') : sayProblem(result),
      });
      return;
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: issuesKey(organizationId) }),
      queryClient.invalidateQueries({ queryKey: homeKey(organizationId) }),
    ]);
    toast.show({ variant: 'success', label: t('changed') });
  };

  return (issue: IssueSummary, body: IssueChange) => {
    void send(issue, body);
  };
}
