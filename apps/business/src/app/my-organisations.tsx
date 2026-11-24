import { attempt, meControllerLeave } from '@mela/api-client';
import { activeMembership } from '@mela/contracts';
import { confirm, showMenu } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { myOrganisationsQuery } from '../features/my-organisations/my-organisations-query';
import { MyOrganisationsScreen } from '../features/my-organisations/my-organisations-screen';
import { useSwitchOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api, ME_QUERY, useCurrentSession } from '../shared/session';

/** Settings › Organisations (decision 1017): switching, leaving and making one. */
export default function MyOrganisationsRoute() {
  const t = useTranslations('myOrganisations');
  const settings = useTranslations('settings');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { user } = useCurrentSession();
  const organisations = useQuery(myOrganisationsQuery);
  const switchTo = useSwitchOrganisation();

  if (user === null) {
    return null;
  }

  const leave = (id: string, name: string) => {
    confirm({
      title: t('leaveTitle', { name }),
      message: t('leaveBody'),
      yes: t('leave'),
      no: t('stay'),
      onYes: () => {
        void attempt(() => meControllerLeave({ client: api, path: { organizationId: id } })).then(
          async (result) => {
            if (!result.ok) {
              toast.show({ variant: 'danger', label: sayProblem(result) });
              return;
            }

            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ME_QUERY }),
              queryClient.invalidateQueries({ queryKey: myOrganisationsQuery.queryKey }),
            ]);
            toast.show({ variant: 'success', label: t('left', { name }) });
          },
        );
      },
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: settings('organisations') }} />
      <MyOrganisationsScreen
        activeId={activeMembership(user)?.id ?? null}
        onCreate={() => {
          router.push('/create-organisation');
        }}
        onLeave={({ id, name }) => {
          showMenu({
            title: name,
            cancel: t('stay'),
            actions: [
              {
                label: t('leave'),
                isDestructive: true,
                onPress: () => {
                  leave(id, name);
                },
              },
            ],
          });
        }}
        onSwitch={({ id, name, isOnlyOwner }) => {
          showMenu({
            title: name,
            message: isOnlyOwner ? t('onlyOwnerNote') : undefined,
            cancel: t('stay'),
            actions: [
              {
                label: t('switch'),
                onPress: () => {
                  switchTo.mutate(id, {
                    onSuccess: () => {
                      router.dismissTo('/');
                    },
                  });
                },
              },
              ...(isOnlyOwner
                ? []
                : [
                    {
                      label: t('leave'),
                      isDestructive: true,
                      onPress: () => {
                        leave(id, name);
                      },
                    },
                  ]),
            ],
          });
        }}
        organisations={organisations.data}
      />
    </>
  );
}
