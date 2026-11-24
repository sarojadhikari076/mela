import { buyerPushDataSchema, type BuyerPushData } from '@mela/contracts';
import { useAndroidPushChannel, useRegisterThisPhone, useTappedPush } from '@mela/native/push';
import { useToast } from '@mela/native/toast';
import { useRouter, type Href } from 'expo-router';
import { useTranslations } from 'use-intl';

import { api, APP, useCurrentSession } from './session';

/** A push's data, checked: one from an older API or anything else opens nothing. */
const readPush = (data: unknown): BuyerPushData | null =>
  buyerPushDataSchema.safeParse(data).data ?? null;

/**
 * Push on this phone in Mela (doc 23's Push; decision 1050), for the root layout: registered for
 * the account signed in, at sign-in and as its language changes; Android's channel named in the
 * app's language; and a tapped push opened over the tabs, if it was sent to the account here. One
 * sent before a sign-out says so rather than opening someone else's order.
 */
export function usePushOnThisPhone(): void {
  const t = useTranslations('push');
  const router = useRouter();
  const { toast } = useToast();
  const { isSignedIn, user } = useCurrentSession();

  useRegisterThisPhone({
    api,
    app: APP,
    userId: user?.id ?? null,
    language: user?.language ?? null,
  });
  useAndroidPushChannel(t('channel'));
  useTappedPush(
    readPush,
    ({ userId, path }) => {
      if (user?.id !== userId) {
        toast.show({ variant: 'default', label: t('notHere') });
        return;
      }

      // From the tab it opens over, not on top of a sheet left open.
      if (router.canDismiss()) {
        router.dismissAll();
      }

      // The schema holds a push to one of the app's own paths; Expo Router types only literal ones.
      router.push(path as Href);
    },
    // Whose it is can't be said until a signed-in account's details are read.
    !isSignedIn || user !== null,
  );
}
