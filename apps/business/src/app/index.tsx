import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { HomeScreen } from '../features/home/home-screen';
import { LockOffer } from '../features/lock/lock-offer';
import { useAppLock } from '../shared/app-lock';
import { auth, ME_QUERY, useCurrentSession, useSignOut } from '../shared/session';

export default function HomeRoute() {
  const t = useTranslations('home');
  const { toast } = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useCurrentSession();
  const lock = useAppLock();
  const signOut = useSignOut();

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

  // Offered once on a phone that can lock, until it's turned on or put off (decision 981).
  const lockOffer = !lock.isOn && !lock.isOffered && lock.methodName && (
    <LockOffer
      methodName={lock.methodName}
      onDismiss={lock.dismissOffer}
      onTurnOn={() => {
        void lock.setOn(true);
      }}
    />
  );

  return (
    <HomeScreen
      isSwitching={switchTo.isPending}
      notice={lockOffer}
      onOpenSettings={() => {
        router.push('/settings');
      }}
      onSignOut={signOut}
      onSwitch={(organizationId) => {
        switchTo.mutate(organizationId);
      }}
      user={user}
    />
  );
}
