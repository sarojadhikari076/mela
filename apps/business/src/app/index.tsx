import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { HomeScreen } from '../features/home/home-screen';
import { auth, ME_QUERY, useCurrentSession } from '../shared/session';

export default function HomeRoute() {
  const t = useTranslations('home');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useCurrentSession();

  const switchTo = useMutation({
    mutationFn: async (organizationId: string) => {
      const { error } = await auth.organization.setActive({ organizationId });

      if (error) {
        throw new Error(error.message ?? error.statusText);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ME_QUERY }),
    onError: () => {
      toast.show({ variant: 'danger', label: t('switchFailed') });
    },
  });

  if (user === null) {
    return null;
  }

  // The Expo client forgets the session before it asks the API, so this works with no signal; the
  // cache is emptied either way, so the next person to sign in sees none of it.
  async function signOut() {
    try {
      await auth.signOut();
    } finally {
      queryClient.clear();
    }
  }

  return (
    <HomeScreen
      isSwitching={switchTo.isPending}
      onSignOut={() => {
        signOut().catch(() => undefined);
      }}
      onSwitch={(organizationId) => {
        switchTo.mutate(organizationId);
      }}
      user={user}
    />
  );
}
