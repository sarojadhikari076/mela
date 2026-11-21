import { myDevicesControllerRegister } from '@mela/api-client';
import {
  PUSH_KINDS,
  PUSH_RECIPIENTS,
  type CurrentUser,
  type Language,
  type PushKind,
} from '@mela/contracts';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { PHONE } from './phone';
import { api, APP, PHONE_SCOPE, useCurrentSession } from './session';

/*
 * Push on this phone (doc 23's Push; decision 1001). The API decides who is pushed what; the app
 * asks the phone's permission at a moment that explains it, registers the phone for the account in
 * use, and opens what a tapped push is about.
 */

/** Expo's project, which a push token belongs to: none until the EAS project exists (M0, doc 20). */
const EAS_PROJECT_ID: unknown = (
  Constants.expoConfig?.extra?.eas as { projectId?: unknown } | undefined
)?.projectId;

/** Whether this build can be given a push token at all. */
export const CAN_TAKE_PUSHES = typeof EAS_PROJECT_ID === 'string';

/** Android sends each push through a channel the app made; the API names this one. */
const CHANNEL = 'default';

/** The push offer, once answered, isn't made again on this phone. */
const OFFERED = 'push-offered';

/** What the last install chose, cleared on a first launch (decision 994). */
export const PUSH_SETTINGS = [OFFERED] as const;

/** A push that arrives while the app is open shows as it would were the app closed. */
export function showPushesWhileOpen(): void {
  Notifications.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
  });
}

/** `undetermined` until the phone's owner has been asked, `denied` once only Settings can change it. */
export type PushPermission = 'granted' | 'undetermined' | 'denied';

/** The phone's answer, asked again as the app comes back, as from iOS's Settings. */
export const pushPermissionQuery = queryOptions({
  queryKey: [PHONE_SCOPE, 'push-permission'] as const,
  queryFn: async (): Promise<PushPermission> => {
    const { granted, canAskAgain, ios } = await Notifications.getPermissionsAsync();

    if (granted || ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
      return 'granted';
    }

    return canAskAgain ? 'undetermined' : 'denied';
  },
  staleTime: 0,
});

/** Asks the phone's owner, once, and reads the answer back. */
export function useAskForPushes(): () => Promise<void> {
  const queryClient = useQueryClient();

  return async () => {
    await Notifications.requestPermissionsAsync();
    await queryClient.invalidateQueries({ queryKey: pushPermissionQuery.queryKey });
  };
}

/**
 * Today's offer (decision 1001): made once on a phone not yet asked, and only after the app lock's
 * offer is answered, so a new phone never shows two at once.
 */
export function usePushOffer(isLockOfferShown: boolean) {
  const permission = useQuery(pushPermissionQuery).data;
  const ask = useAskForPushes();
  const [isAnswered, setIsAnswered] = useState(() => PHONE.read(OFFERED) === 'yes');
  const answer = () => {
    PHONE.write(OFFERED, 'yes');
    setIsAnswered(true);
  };

  return {
    isShown: !isLockOfferShown && !isAnswered && permission === 'undetermined',
    turnOn: () => {
      answer();
      void ask();
    },
    dismiss: answer,
  };
}

/** The pushes someone with these roles is sent, which Settings lists to switch off. */
export function pushKindsFor(user: Pick<CurrentUser, 'memberships'>): PushKind[] {
  return PUSH_KINDS.filter((kind) =>
    user.memberships.some(({ role }) => PUSH_RECIPIENTS[kind].includes(role)),
  );
}

async function registerThisPhone(projectId: string, language: Language): Promise<void> {
  const { data: pushToken } = await Notifications.getExpoPushTokenAsync({ projectId });

  await myDevicesControllerRegister({
    client: api,
    body: {
      app: APP,
      platform: Platform.OS === 'android' ? 'android' : 'ios',
      pushToken,
      language,
    },
    throwOnError: true,
  });
}

/**
 * Registers this phone for the account in use, once the phone allows pushes: at sign-in, at each
 * switch of account, and as the account's language changes, which a push is written in. The API
 * keeps one row a session, so an account signed out anywhere is pushed nothing here.
 */
export function useRegisterThisPhone(): void {
  const { account, user } = useCurrentSession();
  const permission = useQuery(pushPermissionQuery).data;
  const userId = account?.userId ?? null;
  const language = user?.language ?? null;

  useEffect(() => {
    if (typeof EAS_PROJECT_ID !== 'string' || permission !== 'granted' || !userId || !language) {
      return;
    }

    // Tried again at the next launch, switch or change of language: nothing waits on it.
    registerThisPhone(EAS_PROJECT_ID, language).catch(() => undefined);
  }, [userId, language, permission]);
}

/** Android's channel for Mela Business's pushes, named in the language the app reads in. */
export function useAndroidPushChannel(name: string): void {
  useEffect(() => {
    if (Platform.OS === 'android') {
      void Notifications.setNotificationChannelAsync(CHANNEL, {
        name,
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
  }, [name]);
}
