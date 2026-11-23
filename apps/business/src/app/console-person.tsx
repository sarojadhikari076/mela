import { PLATFORM_ROLE_LABELS, PLATFORM_ROLES, type PlatformRole } from '@mela/contracts';
import { showMenu } from '@mela/native/action-menu';
import { ErrorState } from '@mela/native/ui/empty-state';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { personQuery } from '../features/console/directory-queries';
import { PersonPage } from '../features/console/person-page';
import { useConsoleAction } from '../features/console/use-console-action';
import { useCurrentSession } from '../shared/session';

/**
 * One person in the console (decision 1031): an admin changes their Mela access after a yes,
 * signs them out, resets their two-step with how they checked who it was, and disables or enables
 * the account. Nobody changes their own access or disables themselves.
 */
export default function ConsolePersonRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, account } = useCurrentSession();
  const person = useQuery(personQuery(id));
  const { start } = useConsoleAction();

  if (person.data === undefined) {
    return (
      <>
        <Stack.Screen options={{ title: 'Person' }} />
        <SettingsPage>
          {person.isError ? (
            <ErrorState
              onRetry={() => {
                void person.refetch();
              }}
              retry="Try again"
              title="This person couldn’t be read."
            />
          ) : (
            <RowsSkeleton rows={6} />
          )}
        </SettingsPage>
      </>
    );
  }

  const { name, platformRole } = person.data.user;

  // A change of Mela access asks why, as every staff action does (decision 1063).
  const setRole = (role: PlatformRole | null) => {
    start('userRole', { id, subject: name, value: role ?? 'NONE' });
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Person' }} />
      <PersonPage
        detail={person.data}
        isAdmin={user?.platformRole === 'ADMIN'}
        isSelf={account?.userId === id}
        onAccess={() => {
          showMenu({
            title: `${name}’s Mela access`,
            cancel: 'Close',
            actions: [
              ...PLATFORM_ROLES.filter((role) => role !== platformRole).map((role) => ({
                label: PLATFORM_ROLE_LABELS[role],
                onPress: () => {
                  setRole(role);
                },
              })),
              ...(platformRole === null
                ? []
                : [
                    {
                      label: 'No access',
                      isDestructive: true,
                      onPress: () => {
                        setRole(null);
                      },
                    },
                  ]),
            ],
          });
        }}
        onAction={(action) => {
          start(action, { id, subject: name });
        }}
        onOrganisation={(organizationId) => {
          router.push({ pathname: '/console-organisation', params: { id: organizationId } });
        }}
      />
    </>
  );
}
