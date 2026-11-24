import { myPreferencesControllerUpdate } from '@mela/api-client';
import type { StartPage } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslations } from 'use-intl';

import { useActiveOrganisation } from '../../shared/organisations';
import { api, useCurrentSession } from '../../shared/session';
import { startTabFor } from '../../shared/tabs';

import { preferencesQuery } from './push-preferences';

/**
 * The page the account opens on, the dashboard's Account › Preferences (845, 1028): shown at once,
 * and put back with a message if the API doesn't take it.
 */
export function useChangeStartPage() {
  const t = useTranslations('settings');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { queryKey } = preferencesQuery;

  return useMutation({
    mutationFn: async (startPage: StartPage) =>
      (
        await myPreferencesControllerUpdate({
          client: api,
          body: { startPage },
          throwOnError: true,
        })
      ).data,
    onMutate: async (startPage) => {
      await queryClient.cancelQueries({ queryKey });
      const before = queryClient.getQueryData(queryKey);

      if (before) {
        queryClient.setQueryData(queryKey, { ...before, startPage });
      }

      return { before };
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(queryKey, preferences);
    },
    onError: (_error, _startPage, saved) => {
      if (saved?.before) {
        queryClient.setQueryData(queryKey, saved.before);
      }

      toast.show({ variant: 'danger', label: t('startPageFailed') });
    },
  });
}

/**
 * The sign-in the app last opened its start page for, held in memory only: once a sign-in, so the
 * tabs remounting on a switch of organisation, or Home pressed later, stays where it is.
 */
let openedFor: string | null = null;

/**
 * Opens the tab the person chose to start on, once a sign-in (decision 1028), as the dashboard's
 * signing in lands on it (845). Only from Home as the app opened: a push or a link that opened a
 * page, or a tab already pressed, wins. Where the organisation in use has no such tab, Home stays.
 */
export function useOpenOnStartPage() {
  const router = useRouter();
  const pathname = usePathname();
  const { account } = useCurrentSession();
  const { organisation } = useActiveOrganisation();
  const signIn = account?.sessionToken ?? null;
  const preferences = useQuery({ ...preferencesQuery, enabled: signIn !== null });
  const startPage = preferences.data?.startPage;
  const hasAnswer = startPage !== undefined || preferences.isError;

  useEffect(() => {
    if (signIn === null || openedFor === signIn || organisation === null || !hasAnswer) {
      return;
    }

    openedFor = signIn;
    const tab = startPage === undefined ? null : startTabFor(startPage, organisation);

    if (tab !== null && pathname === '/') {
      router.navigate(tab);
    }
  }, [signIn, organisation, hasAnswer, startPage, pathname, router]);
}
