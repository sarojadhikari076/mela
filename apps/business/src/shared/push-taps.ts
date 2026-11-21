import { activeMembership, pushDataSchema, type PushData } from '@mela/contracts';
import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useToast } from 'heroui-native';
import { useEffect, useEffectEvent } from 'react';
import { useTranslations } from 'use-intl';

import { deviceAccountsQuery, useSwitchAccount } from './accounts';
import { useSwitchOrganisation } from './organisations';
import { useAndroidPushChannel, useRegisterThisPhone } from './push';
import { useCurrentSession } from './session';

/**
 * Opens what a push is about, in the account and organisation it was sent for, since several of
 * each can be on one phone: switched to first, as the account sheet and the switcher would.
 */
function useOpenPush(): (push: PushData) => Promise<void> {
  const t = useTranslations('push');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { account, user } = useCurrentSession();
  const switchAccount = useSwitchAccount();
  const switchOrganisation = useSwitchOrganisation();

  return async ({ userId, organizationId, path }) => {
    const isOtherAccount = account?.userId !== userId;

    if (isOtherAccount) {
      const accounts = await queryClient.query(deviceAccountsQuery);
      const sentTo = accounts.find((signedIn) => signedIn.userId === userId);

      if (!sentTo) {
        toast.show({ variant: 'default', label: t('notHere') });

        return;
      }

      await switchAccount.mutateAsync(sentTo.sessionToken);
    }

    if (isOtherAccount || !user || activeMembership(user)?.id !== organizationId) {
      await switchOrganisation.mutateAsync(organizationId);
    }

    // From the tab it opens on, not on top of a sheet left open: one pushed over a page sheet
    // would show as another sheet.
    if (router.canDismiss()) {
      router.dismissAll();
    }

    // The schema holds a push to one of the app's own paths; Expo Router types only literal ones.
    router.push(path as Href);
  };
}

/**
 * A tapped push, whether it opened the app or found it open (decision 1001). Read once: cleared
 * as it's handled, so coming back to the app doesn't open it again. One that doesn't parse, from
 * an older API or anything else, opens the app where it was.
 */
export function useOpenTappedPush(): void {
  const response = Notifications.useLastNotificationResponse();
  const open = useOpenPush();
  const onTap = useEffectEvent((push: PushData) => {
    // A failed switch has said so already, in its own toast.
    open(push).catch(() => undefined);
  });

  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
      return;
    }

    Notifications.clearLastNotificationResponse();

    const push = pushDataSchema.safeParse(response.notification.request.content.data);

    if (push.success) {
      onTap(push.data);
    }
  }, [response]);
}

/**
 * Push on this phone (decision 1001), for the root layout: registered for the account in use,
 * Android's channel named in the app's language, and a tapped push opened.
 */
export function usePushOnThisPhone(): void {
  const t = useTranslations('push');

  useRegisterThisPhone();
  useAndroidPushChannel(t('channel'));
  useOpenTappedPush();
}
