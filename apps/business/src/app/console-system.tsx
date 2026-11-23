import { ErrorState } from '@mela/native/ui/empty-state';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';

import { systemQuery } from '../features/console/platform-queries';
import { SystemPage } from '../features/console/system-page';
import { useConsoleAction } from '../features/console/use-console-action';
import { showMenu } from '../shared/action-menu';
import { useCurrentSession } from '../shared/session';
import { SettingsPage } from '../shared/settings-page';

/** How Mela stands now (decision 1032): read each time it opens, and retried from a queue's menu. */
export default function ConsoleSystemRoute() {
  const { user } = useCurrentSession();
  const system = useQuery(systemQuery);
  const { item } = useConsoleAction();

  return (
    <>
      <Stack.Screen options={{ title: 'System' }} />
      {system.data === undefined ? (
        <SettingsPage>
          {system.isError ? (
            <ErrorState
              onRetry={() => {
                void system.refetch();
              }}
              retry="Try again"
              title="The system couldn’t be read."
            />
          ) : (
            <RowsSkeleton rows={6} />
          )}
        </SettingsPage>
      ) : (
        <SystemPage
          onQueue={
            user?.platformRole === 'ADMIN'
              ? (name) => {
                  showMenu({
                    title: name,
                    cancel: 'Close',
                    actions: [item('queueRetry', { id: name, subject: name })],
                  });
                }
              : undefined
          }
          system={system.data}
        />
      )}
    </>
  );
}
