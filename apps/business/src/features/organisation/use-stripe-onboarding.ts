import {
  attempt,
  stripeControllerCurrent,
  stripeControllerOnboardingLink,
  stripeControllerRefresh,
} from '@mela/api-client';
import { payoutAccountSchema } from '@mela/contracts';
import { queryOptions, useQueryClient } from '@tanstack/react-query';
import {
  openBrowserAsync,
  WebBrowserPresentationStyle,
  WebBrowserResultType,
} from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useTranslations } from 'use-intl';

import { useProblem } from '../../shared/problem';
import { api } from '../../shared/session';

/** The organisation's Stripe account as the API last knew it. */
export const payoutsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ['payouts', organizationId, 'stripe'] as const,
    queryFn: async () => {
      const reply = await stripeControllerCurrent({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return payoutAccountSchema.parse(reply.data);
    },
  });

/**
 * Stripe's onboarding from the phone (decision 1025): a link made for this organisation, opened in
 * the phone's own in-app browser, and the account asked about again once the browser closes, or,
 * on Android, whose browser doesn't say when, once the app is back in front. Coming back proves
 * nothing by itself, and a webhook can be missed, so the API asks Stripe where things stand.
 */
export function useStripeOnboarding(organizationId: string) {
  const t = useTranslations('orgPayouts');
  const sayProblem = useProblem();
  const queryClient = useQueryClient();
  const [isOpening, setIsOpening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isAway = useRef(false);

  const refresh = async () => {
    isAway.current = false;
    await stripeControllerRefresh({ client: api, path: { orgId: organizationId } }).catch(
      () => undefined,
    );
    await queryClient.invalidateQueries({ queryKey: payoutsQuery(organizationId).queryKey });
  };

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active' && isAway.current) {
        void refresh();
      }
    });

    return () => {
      listener.remove();
    };
  });

  return {
    isOpening,
    problem,
    refresh,
    open: async () => {
      setProblem(null);
      setIsOpening(true);

      const link = await attempt(
        () => stripeControllerOnboardingLink({ client: api, path: { orgId: organizationId } }),
        t('unreachable'),
      );

      if (!link.ok || link.data === undefined) {
        setProblem(link.ok ? t('unreachable') : sayProblem(link));
        setIsOpening(false);

        return;
      }

      isAway.current = true;
      const result = await openBrowserAsync(link.data.url, {
        presentationStyle: WebBrowserPresentationStyle.PAGE_SHEET,
      });

      setIsOpening(false);

      if (result.type !== WebBrowserResultType.OPENED) {
        await refresh();
      }
    },
  };
}
