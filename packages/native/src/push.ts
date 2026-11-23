import { myDevicesControllerRegister, type ApiClient } from '@mela/api-client';
import type { Language, NativeApp } from '@mela/contracts';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform } from 'react-native';

import type { DeviceStore } from './device-store';

/*
 * Push on a phone, for both apps (doc 23's Push; decisions 1001 and 1050). The API decides who is
 * pushed what; an app asks the phone's permission at a moment that explains it, registers the
 * phone for the account in use, and opens what a tapped push is about. Which pushes an app lists,
 * and how a tap finds its account, stay with the app.
 */

/** Expo's project, which a push token belongs to: none until the EAS project exists (M0, doc 20). */
const EAS_PROJECT_ID: unknown = (
  Constants.expoConfig?.extra?.eas as { projectId?: unknown } | undefined
)?.projectId;

/** Whether this build can be given a push token at all. */
export const CAN_TAKE_PUSHES = typeof EAS_PROJECT_ID === 'string';

/** Android sends each push through a channel the app made; the API names this one. */
const CHANNEL = 'default';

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

/**
 * The phone's answer, asked again as the app comes back, as from iOS's Settings. Under the scope
 * both apps keep out of an account's own answers, as it is the phone's.
 */
export const pushPermissionQuery = queryOptions({
  queryKey: ['phone', 'push-permission'] as const,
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

type RegisterArgs = { api: ApiClient; app: NativeApp; projectId: string; language: Language };

async function registerThisPhone({ api, app, projectId, language }: RegisterArgs): Promise<void> {
  const { data: pushToken } = await Notifications.getExpoPushTokenAsync({ projectId });

  await myDevicesControllerRegister({
    client: api,
    body: {
      app,
      platform: Platform.OS === 'android' ? 'android' : 'ios',
      pushToken,
      language,
    },
    throwOnError: true,
  });
}

export type RegisterThisPhoneArgs = {
  api: ApiClient;
  app: NativeApp;
  /** The account in use, or null with nobody signed in. */
  userId: string | null;
  /** The language its pushes are written in, once known. */
  language: Language | null;
};

/**
 * Registers this phone for the account in use, once the phone allows pushes: at sign-in, at each
 * switch of account, and as the account's language changes, which a push is written in. The API
 * keeps one row a session, so an account signed out anywhere is pushed nothing here.
 */
export function useRegisterThisPhone({ api, app, userId, language }: RegisterThisPhoneArgs): void {
  const permission = useQuery(pushPermissionQuery).data;

  useEffect(() => {
    if (typeof EAS_PROJECT_ID !== 'string' || permission !== 'granted' || !userId || !language) {
      return;
    }

    // Tried again at the next launch, switch or change of language: nothing waits on it.
    registerThisPhone({ api, app, projectId: EAS_PROJECT_ID, language }).catch(() => undefined);
  }, [api, app, userId, language, permission]);
}

/** Android's channel for an app's pushes, named in the language the app reads in. */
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

/** What a push carries, checked: anything else, from an older API or elsewhere, opens nothing. */
export type PushReader<Push> = (data: unknown) => Push | null;

/**
 * A tapped push, whether it opened the app or found it open (decisions 1001 and 1050). Read once:
 * cleared as it's handled, so coming back to the app doesn't open it again. Held while the app
 * isn't ready to say whose it is, such as before the account's details are read on a cold start.
 */
export function useTappedPush<Push>(
  read: PushReader<Push>,
  onTap: (push: Push) => void,
  isReady = true,
): void {
  const response = Notifications.useLastNotificationResponse();
  const tapped = useEffectEvent(onTap);

  useEffect(() => {
    if (
      !isReady ||
      !response ||
      response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
    ) {
      return;
    }

    Notifications.clearLastNotificationResponse();

    const push = read(response.notification.request.content.data);

    if (push !== null) {
      tapped(push);
    }
  }, [response, read, isReady]);
}

/** The push offer, once answered, isn't made again on this phone. */
const OFFERED = 'push-offered';

/** What the last install chose, cleared on a first launch (decision 994). */
export const PUSH_SETTINGS = [OFFERED] as const;

/**
 * Pushes, offered once on a phone not yet asked, saying what they are before the phone asks
 * (decisions 1001 and 1050), and not while something else is being offered.
 */
export function usePushOffer(phone: DeviceStore, isBlocked: boolean) {
  const permission = useQuery(pushPermissionQuery).data;
  const ask = useAskForPushes();
  const [isAnswered, setIsAnswered] = useState(() => phone.read(OFFERED) === 'yes');
  const answer = () => {
    phone.write(OFFERED, 'yes');
    setIsAnswered(true);
  };

  return {
    isShown: !isBlocked && !isAnswered && permission === 'undetermined',
    turnOn: () => {
      answer();
      void ask();
    },
    dismiss: answer,
  };
}
