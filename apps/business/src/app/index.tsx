import { Screen } from '@mela/native/screen';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { Spinner, useToast } from 'heroui-native';
import { useCallback } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { HomeScreen } from '../features/home/home-screen';
import { LockOffer } from '../features/lock/lock-offer';
import { deviceAccountsQuery } from '../shared/accounts';
import { useAppLock } from '../shared/app-lock';
import { heldInvitation } from '../shared/invitation';
import { OfflineNotice } from '../shared/offline-notice';
import { auth, ME_QUERY, useCurrentSession } from '../shared/session';

export default function HomeRoute() {
  const t = useTranslations('home');
  const { toast } = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, updatedAt } = useCurrentSession();
  const lock = useAppLock();
  // Read ahead, so the account sheet opens at its full height rather than growing (decision 991).
  useQuery(deviceAccountsQuery);

  // An invitation held while its person signed in or added their account opens again here (994).
  useFocusEffect(
    useCallback(() => {
      if (heldInvitation() !== null) {
        router.push('/invite');
      }
    }, [router]),
  );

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

  // Until the API says who is signed in: as the app opens, and as a switch of account lands.
  if (user === null) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <Spinner />
        </View>
      </Screen>
    );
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
      notice={
        <>
          <OfflineNotice updatedAt={updatedAt} />
          {lockOffer}
        </>
      }
      onOpenAccount={() => {
        router.push('/account');
      }}
      onSwitch={(organizationId) => {
        switchTo.mutate(organizationId);
      }}
      user={user}
    />
  );
}
