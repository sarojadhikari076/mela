'use client';

import {
  attempt,
  checkoutsControllerFind,
  checkoutsControllerStartPayment,
} from '@mela/api-client';
import {
  checkoutPaymentSchema,
  checkoutSchema,
  type CheckoutPayment,
  type CheckoutView,
  type PaymentProviderId,
} from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';

import type { PaymentStartFailure } from './payment-start-alert';
import { leaveFor } from './wallet-choice';

type FailureArgs = { status: number | null; code: string | null };

/** A failure that says nothing about the checkout itself, so trying again may well work. */
function isPassing({ status, code }: FailureArgs): boolean {
  return status === null || status >= 500 || code === 'PAYMENTS_UNAVAILABLE';
}

type UsePaymentStartArgs = {
  id: string;
  token: string | null | undefined;
  setCheckout: (checkout: CheckoutView) => void;
  /** Stripe's form is ready, so the page moves to the payment step. */
  onForm: () => void;
};

/**
 * Asking the API for a payment, and what follows: Stripe's form in our page, a wallet's page by
 * leaving for it (decision 437), or, for a free basket, the order already placed. The checkout is
 * read back afterwards, because starting a payment extends the hold.
 */
export function usePaymentStart({ id, token, setCheckout, onForm }: UsePaymentStartArgs) {
  const t = useTranslations('checkout');
  const language = useLocale();
  const problemText = useProblemText();
  const [payment, setPayment] = useState<CheckoutPayment | null>(null);
  const [failure, setFailure] = useState<PaymentStartFailure | null>(null);
  const headers = { 'x-checkout-token': token ?? '' };

  async function refresh() {
    const { data } = await checkoutsControllerFind({ client: browserApi, path: { id }, headers });

    if (data) {
      setCheckout(checkoutSchema.parse(data));
    }
  }

  /** True once the buyer is on their way to pay: on our page for Stripe, or off to a wallet's. */
  async function start(saved: CheckoutView, provider?: PaymentProviderId): Promise<boolean> {
    const result = await attempt(
      () =>
        checkoutsControllerStartPayment({
          client: browserApi,
          path: { id },
          headers,
          body: { ...(provider && { provider }), language },
        }),
      t('noPayment'),
    );

    if (!result.ok) {
      // No answer, the server failing, or the provider refusing to open a payment can each work
      // on a second press, and nobody was charged by any of them; a refusal such as sold-out
      // tickets can't be pressed through. Counted rather than replaced, so a second failure in a
      // row can say how long the hold lasts (decision 862).
      const canRetry = isPassing(result);

      setFailure((last) => ({
        message: canRetry ? t('noPayment') : problemText(result),
        canRetry,
        count: (last?.count ?? 0) + 1,
      }));
      // A refusal can mean another tab changed the basket, so the total shown is read again.
      await refresh();
      return false;
    }

    setFailure(null);

    const started = checkoutPaymentSchema.parse(result.data);
    const { confirmation } = started;

    if (confirmation && confirmation.provider !== 'STRIPE') {
      leaveFor(confirmation);
      return true;
    }

    if (started.orderCode === null) {
      setPayment(started);
      onForm();
    } else {
      // A free order is already placed, and its code is in this very reply. The confirmation is
      // shown from that, never from the read below: if that read fails, a buyer who already owns
      // tickets would be put back on the details form and told they haven't been charged.
      setCheckout({ ...saved, status: 'COMPLETED', orderCode: started.orderCode });
    }

    // A failure here leaves the state as it is, because what we already hold is newer than
    // anything this could restore.
    const finished = await attempt(() =>
      checkoutsControllerFind({ client: browserApi, path: { id }, headers }),
    );

    if (finished.ok && finished.data) {
      setCheckout(checkoutSchema.parse(finished.data));
    }

    return true;
  }

  /** Stripe's, once started. A wallet's is never kept: the buyer has left for its page. */
  const form = payment?.confirmation?.provider === 'STRIPE' ? payment.confirmation : null;

  return { payment, form, failure, error: failure?.message ?? null, start, refresh };
}
