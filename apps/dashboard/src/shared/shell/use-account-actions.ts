'use client';

import { toast } from '@heroui/react';
import { attempt, meControllerUpdate } from '@mela/api-client';
import { LANGUAGES } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_MAX_AGE_SECONDS } from '../../i18n/language';
import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';

/*
 * What the account menu, the organisation picker and the command palette all do, written once so
 * the palette can never sign out, switch or change language differently from the menus.
 */

/** Signs out, then goes to the sign-in page. */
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
