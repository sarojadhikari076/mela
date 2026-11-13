'use client';

import { toast } from '@heroui/react';
import { attempt, meControllerUpdate } from '@mela/api-client';
import { LANGUAGES } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';

import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_MAX_AGE_SECONDS } from '../../i18n/language';
import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';

/*
 * What the account menu, the organisation picker and the command palette all do, written once so
 * the palette can never sign out, switch or change language differently from the menus.
 */

/** Signs out of every account on this browser, as multi-session's sign-out does, then to sign-in. */
export function useSignOut(): () => Promise<void> {
  const router = useRouter();

  return async () => {
    const failure = await runAuthCall(() => authClient.signOut());

    if (failure) {
      toast.danger(failure);
      return;
    }

    router.replace('/sign-in');
    router.refresh();
  };
}

/** Makes another of the person's organisations the active one, and draws the page again for it. */
export function useSwitchOrganization(): (organizationId: string) => Promise<void> {
  const router = useRouter();

  return async (organizationId) => {
    const failure = await runAuthCall(() => authClient.organization.setActive({ organizationId }));

    if (failure) {
      toast.danger(failure);
      return;
    }

    router.refresh();
  };
}

/**
 * The dashboard's language, saved on the account so it follows the person to any device, and in a
 * cookie so the sign-in page speaks it next time too. The page is then drawn again in it.
 */
export function useChooseLanguage() {
  const t = useTranslations('account');
  const language = useLocale();
  const router = useRouter();
  const [isSaving, startSaving] = useTransition();

  function choose(next: string) {
    const chosen = LANGUAGES.find((candidate) => candidate === next);

    if (!chosen || chosen === language || isSaving) {
      return;
    }

    startSaving(async () => {
      const result = await attempt(() =>
        meControllerUpdate({ client: browserApi, body: { language: chosen } }),
      );

      if (!result.ok) {
        toast.danger(t('languageFailed'));
        return;
      }

      document.cookie = `${LANGUAGE_COOKIE}=${chosen}; path=/; max-age=${String(LANGUAGE_COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
      router.refresh();
    });
  }

  return { language, choose };
}

/**
 * The home page as a whole new document, not a client navigation: after the account changes, the
 * page, its organisation and every cached answer belonged to the one before.
 */
function homePage(): URL {
  return new URL('/', window.location.origin);
}

/** Another account signed in on this browser, as the account switcher lists it (decision 615). */
export type DeviceAccount = { sessionToken: string; name: string; email: string };

/**
 * Every account signed in on this browser, read once when the menu that shows them mounts. Null
 * until it answers, and empty if it can't: the menu still works without the switcher.
 */
export function useDeviceAccounts(): DeviceAccount[] | null {
  const [accounts, setAccounts] = useState<DeviceAccount[] | null>(null);

  useEffect(() => {
    let current = true;

    // Reading the session first lets the API add this one to the list if it predates the
    // switcher, so switching away from it can't lose it (decision 615).
    void authClient
      .getSession()
      .then(() => authClient.multiSession.listDeviceSessions())
      .then(({ data }) => {
        if (current) {
          setAccounts(
            (data ?? []).map(({ session, user }) => ({
              sessionToken: session.token,
              name: user.name,
              email: user.email,
            })),
          );
        }
      })
      .catch(() => {
        if (current) {
          setAccounts([]);
        }
      });

    return () => {
      current = false;
    };
  }, []);

  return accounts;
}

/**
 * Opens the dashboard as another account already signed in on this browser. A full load of the
 * home page, not a refresh: the page, its organisation and every cached answer were the other
 * account's, and the new one may not belong to that organisation at all.
 */
export function useSwitchAccount(): (sessionToken: string) => Promise<void> {
  const t = useTranslations('account');

  return async (sessionToken) => {
    const failure = await runAuthCall(() => authClient.multiSession.setActive({ sessionToken }));

    if (failure) {
      toast.danger(t('switchFailed'));
      return;
    }

    window.location.assign(homePage());
  };
}

/**
 * Signs this account out and leaves the others signed in: Better Auth makes the next one active,
 * or ends the session cookie if there is none, and the home page then shows whichever it is.
 */
export function useSignOutOfAccount(): (sessionToken: string) => Promise<void> {
  return async (sessionToken) => {
    const failure = await runAuthCall(() => authClient.multiSession.revoke({ sessionToken }));

    if (failure) {
      toast.danger(failure);
      return;
    }

    window.location.assign(homePage());
  };
}
