import { languageOf, type CheckoutDetails, type CheckoutView } from '@mela/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { accountOrdersQuery } from '../../shared/account-orders';
import { keepOrders } from '../../shared/kept-orders';

import { checkoutCalls, type Refusal } from './checkout-api';
import { checkoutToken, forgetCheckout } from './checkout-keys';
import { stageOf } from './checkout-stage';
import { confirmPaid, holdAgain, payCheckout, type PaymentEnd } from './pay-checkout';
import { useRefusalWords } from './refusal-words';

class Refused extends Error {
  readonly refusal: Refusal;

  constructor(refusal: Refusal) {
    super(refusal.message);
    this.name = 'Refused';
    this.refusal = refusal;
  }
}

/** The checkout as the API answers it, read with this phone's token and never kept. */
function useCheckoutView(id: string) {
  const queryClient = useQueryClient();
  const token = checkoutToken(id);
  const calls = checkoutCalls(id, token ?? '');
  const key = ['checkout', id] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const found = await calls.find();

      if (!found.ok) {
        throw new Refused(found.refusal);
      }

      return found.data;
    },
    enabled: token !== null,
    gcTime: 0,
    staleTime: Number.POSITIVE_INFINITY,
    retry: (count, error) =>
      !(error instanceof Refused && (error.refusal.status ?? 500) < 500) && count < 2,
  });
  const status = query.error instanceof Refused ? (query.error.refusal.status ?? 500) : null;
  const isRefused = status !== null && status >= 400 && status < 500;

  return {
    calls,
    query,
    stage: stageOf(query.data, { hasToken: token !== null, isError: query.isError, isRefused }),
    show: (next: CheckoutView) => {
      queryClient.setQueryData(key, next);
    },
  };
}

/**
 * A checkout on this phone (decision 1039): read from the API with the token only this phone
 * holds, never kept with the person's answers, since it holds their details and changes by the
 * second. Paying saves the details, starts the payment, shows Stripe's sheet, then asks the API
 * until the order exists, as the storefront does; the hold's end is the server's to say.
 */
export function useCheckout(id: string) {
  const t = useTranslations('checkout');
  const language = languageOf(useLocale());
  const queryClient = useQueryClient();
  const refusalWords = useRefusalWords();
  const { calls, query, stage, show } = useCheckoutView(id);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const checkout = query.data;

  async function confirm(): Promise<void> {
    setIsConfirming(true);

    const confirmed = await confirmPaid(calls);

    setIsConfirming(false);

    if (confirmed === null) {
      setProblem(t('stillChecking'));
    } else {
      show(confirmed);
      finished(confirmed);
    }
  }

  function finished(view: CheckoutView) {
    if (view.status === 'COMPLETED' && view.orderCode !== null && view.orderToken !== null) {
      // Bought here: its tickets are in Tickets from now on, signed in or not (decision 1041).
      keepOrders([
        {
          code: view.orderCode,
          token: view.orderToken,
          status: 'PAID',
          eventName: view.eventName,
          startsAt: view.event.startsAt,
          timezone: view.event.timezone,
          venueName: view.event.venueName,
          city: view.event.city,
        },
      ]);
    }

    if (view.status === 'COMPLETED') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void queryClient.invalidateQueries({ queryKey: accountOrdersQuery.queryKey });
      forgetCheckout(id);
    }
  }

  /** What the screen does with how paying ended. */
  async function settle(end: PaymentEnd): Promise<void> {
    switch (end.kind) {
      case 'paid':
        await confirm();
        return;
      case 'free':
        if (end.checkout !== null) {
          show(end.checkout);
          finished(end.checkout);
        }

        return;
      case 'closed':
        // Closing the sheet keeps the hold; starting again made the hold a little longer.
        void query.refetch();
        return;
      case 'failed':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setProblem(end.message === '' ? t('notCharged') : end.message);
        return;
      case 'walletSoon':
        setProblem(t('walletSoon'));
        return;
      case 'refused':
        setProblem(end.isPromo ? t('promoRemoved') : refusalWords(end.refusal));
        void query.refetch();
    }
  }

  return {
    checkout,
    stage,
    problem,
    isPaying,
    isConfirming,
    clearProblem: () => {
      setProblem(null);
    },
    refetch: () => query.refetch(),
    setCheckout: show,
    calls,
    /** Saves the details, then pays: Stripe's sheet, or nothing at all for a free order. */
    pay: async (details: CheckoutDetails, organiserName: string): Promise<void> => {
      setIsPaying(true);
      setProblem(null);

      const end = await payCheckout({
        calls,
        details,
        organiserName,
        language,
        summaryLabel: (event) => t('walletLabel', { event }),
        onCheckout: show,
      });

      setIsPaying(false);
      await settle(end);
    },
    /** The ended hold's tickets asked for again, with the details already given carried over. */
    holdAgain: async (): Promise<string | null> => {
      const held = checkout && (await holdAgain(id, checkout.eventSlug, language));

      if (held != null && !held.ok) {
        setProblem(refusalWords(held.refusal));
      }

      return held?.ok ? held.data : null;
    },
  };
}
