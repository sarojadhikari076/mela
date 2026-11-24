import { activeMembership, pushDataSchema, type PushData } from '@mela/contracts';
import { useAndroidPushChannel, useTappedPush } from '@mela/native/push';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useTranslations } from 'use-intl';

import { deviceAccountsQuery, useSwitchAccount } from './accounts';
import { useSwitchOrganisation } from './organisations';
import { useRegisterThisPhone } from './push';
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

/** A push's data, checked: one from an older API or anything else opens nothing. */
const readPush = (data: unknown): PushData | null => pushDataSchema.safeParse(data).data ?? null;

/**
 * A tapped push, whether it opened the app or found it open (decision 1001), opened in its account
 * and organisation. A failed switch has said so already, in its own toast.
 */
export function useOpenTappedPush(): void {
  const open = useOpenPush();

  useTappedPush(readPush, (push) => {
    open(push).catch(() => undefined);
  });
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
