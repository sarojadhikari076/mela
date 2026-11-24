import { attempt, platformOrganizerChecksControllerReveal } from '@mela/api-client';
import { revealedAccountSchema } from '@mela/contracts';
import { confirm } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { ErrorState } from '@mela/native/ui/empty-state';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import { useState } from 'react';

import { CheckPage } from '../features/console/check-page';
import { checkQuery } from '../features/console/console-queries';
import { useConsoleAction } from '../features/console/use-console-action';
import { useProblem } from '../shared/problem';
import { api, useCurrentSession } from '../shared/session';

/**
 * One organiser's check (decision 1029): read as it's opened, as its document links expire. An
 * admin opens the full account number after a yes, which the platform log records, and decides.
 */
export default function ConsoleCheckRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useCurrentSession();
  const { toast } = useToast();
  const sayProblem = useProblem();
  const check = useQuery(checkQuery(id));
  const { start } = useConsoleAction();
  const [accountNumber, setAccountNumber] = useState<string | null>(null);

  const reveal = () => {
    confirm({
      title: 'Open the full account number?',
      message: 'The platform log records that you opened it.',
      yes: 'Open it',
      no: 'Not now',
      isDestructive: false,
      onYes: () => {
        void attempt(() =>
          platformOrganizerChecksControllerReveal({ client: api, path: { id } }),
        ).then((result) => {
          if (result.ok) {
            setAccountNumber(revealedAccountSchema.parse(result.data).accountNumber);
          } else {
            toast.show({ variant: 'danger', label: sayProblem(result) });
          }
        });
      },
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Organiser check' }} />
      {check.data === undefined ? (
        <SettingsPage>
          {check.isError ? (
            <ErrorState
              onRetry={() => {
                void check.refetch();
              }}
              retry="Try again"
              title="The check couldn’t be read."
            />
          ) : (
            <RowsSkeleton rows={6} />
          )}
        </SettingsPage>
      ) : (
        <CheckPage
          accountNumber={accountNumber}
          check={check.data}
          isAdmin={user?.platformRole === 'ADMIN'}
          onDecide={(action) => {
            start(action, { id, subject: check.data.organization.name });
          }}
          onDocument={(url) => {
            void openBrowserAsync(url, {
              presentationStyle: WebBrowserPresentationStyle.PAGE_SHEET,
            });
          }}
          onReveal={reveal}
        />
      )}
    </>
  );
}
