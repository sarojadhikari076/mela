import { attempt, issuesControllerLog } from '@mela/api-client';
import { issueDetailSchema } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { issuesKey, loggableEventsQuery } from '../features/issues/issues-query';
import { LogForm } from '../features/issues/log-form';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';

/**
 * Logging something handed in or spotted, in a page sheet over the inbox, or over an event's own
 * issues at that event (decision 1023); it opens once logged.
 */
export default function IssueLogRoute() {
  const t = useTranslations('issues');
  const router = useRouter();
  const { eventId: startEventId } = useLocalSearchParams<{ eventId?: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const events = useQuery({
    ...loggableEventsQuery(organizationId),
    enabled: organisation !== null,
  });

  return (
    <SheetPage title={t('log.title')}>
      {events.data && (
        <LogForm
          events={events.data}
          startEventId={startEventId}
          onLog={async (eventId, body) => {
            const result = await attempt(() =>
              issuesControllerLog({ client: api, path: { orgId: organizationId, eventId }, body }),
            );

            if (!result.ok) {
              return sayProblem(result);
            }

            const issue = issueDetailSchema.parse(result.data);

            await queryClient.invalidateQueries({ queryKey: issuesKey(organizationId) });
            toast.show({
              variant: 'success',
              label: t('log.logged', { reference: issue.reference }),
            });
            router.replace({ pathname: '/issue/[id]', params: { id: issue.id } });

            return null;
          }}
        />
      )}
    </SheetPage>
  );
}
