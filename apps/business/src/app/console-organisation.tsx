import { attempt, platformOrganizationsControllerAddNote } from '@mela/api-client';
import { describeFee } from '@mela/i18n';
import { showMenu } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { ErrorState } from '@mela/native/ui/empty-state';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { CONSOLE_KEY } from '../features/console/console-queries';
import { organisationQuery, policyQuery } from '../features/console/directory-queries';
import { OrganisationPage, type OrganisationTab } from '../features/console/organisation-page';
import { OrganisationTerms } from '../features/console/organisation-terms';
import { useConsoleAction } from '../features/console/use-console-action';
import { useEventMenu } from '../features/console/use-event-menu';
import { useProblem } from '../shared/problem';
import { api, useCurrentSession } from '../shared/session';

/**
 * One organisation in the console (decision 1031): its terms read beside it, its events opening
 * their menus, its team opening each person, staff's notes added here, and for an admin, changing
 * its terms, ending a fee override, and suspending or reinstating it.
 */
export default function ConsoleOrganisationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useCurrentSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const [tab, setTab] = useState<OrganisationTab>('terms');
  const detail = useQuery(organisationQuery(id));
  const policy = useQuery(policyQuery(id));
  const openEvent = useEventMenu();
  const { start, item } = useConsoleAction();
  const isAdmin = user?.platformRole === 'ADMIN';

  if (detail.data === undefined) {
    return (
      <>
        <Stack.Screen options={{ title: 'Organisation' }} />
        <SettingsPage>
          {detail.isError ? (
            <ErrorState
              onRetry={() => {
                void detail.refetch();
              }}
              retry="Try again"
              title="The organisation couldn’t be read."
            />
          ) : (
            <RowsSkeleton rows={6} />
          )}
        </SettingsPage>
      </>
    );
  }

  const { organization } = detail.data;
  const subject = organization.name;

  return (
    <>
      <Stack.Screen options={{ title: 'Organisation' }} />
      <OrganisationPage
        detail={detail.data}
        isAdmin={isAdmin}
        onEvent={openEvent}
        onMember={(userId) => {
          router.push({ pathname: '/console-person', params: { id: userId } });
        }}
        onNote={async (body) => {
          const result = await attempt(() =>
            platformOrganizationsControllerAddNote({ client: api, path: { id }, body: { body } }),
          );

          if (!result.ok) {
            return sayProblem(result);
          }

          await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
          toast.show({ variant: 'success', label: 'Note added' });

          return null;
        }}
        onReinstate={() => {
          start('orgReinstate', { id, subject });
        }}
        onSuspend={() => {
          start('orgSuspend', { id, subject });
        }}
        onTab={setTab}
        tab={tab}
        terms={
          policy.data === undefined ? (
            <RowsSkeleton rows={5} />
          ) : (
            <OrganisationTerms
              currency={organization.currency}
              described={policy.data}
              isAdmin={isAdmin}
              onAddOverride={() => {
                router.push({ pathname: '/console-fee-override', params: { id } });
              }}
              onEdit={(field) => {
                router.push({ pathname: '/console-policy', params: { id, field } });
              }}
              onOverride={(override) => {
                const fee = `${override.currency} ${describeFee(override, override.currency)}`;

                showMenu({
                  title: fee,
                  message: `“${override.reason}”, ${override.createdByName}`,
                  cancel: 'Close',
                  actions: [
                    item('feeOverrideEnd', {
                      id,
                      subject: `${subject}’s ${override.currency} override`,
                      value: override.id,
                    }),
                  ],
                });
              }}
            />
          )
        }
      />
    </>
  );
}
