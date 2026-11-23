import type { CheckoutView } from '@mela/contracts';
import { useEffect } from 'react';

import { keepOrders } from '../../shared/kept-orders';

import { checkoutCalls } from './checkout-api';
import { checkoutToken, forgetCheckout, paidCheckouts } from './checkout-keys';

/** A finished checkout's order, kept on the phone so its tickets open signed out (1041). */
export function keepBought(view: CheckoutView): void {
  if (view.status !== 'COMPLETED' || view.orderCode === null || view.orderToken === null) {
    return;
  }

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

/**
 * The checkouts paid on this phone whose order it never saw, finished as the app starts (decision
 * 1063): one closed while its payment cleared keeps its order on the phone all the same. One the
 * API no longer holds open is let go; one it can't reach yet waits for the next start.
 */
export async function finishPaidCheckouts(): Promise<void> {
  for (const id of paidCheckouts()) {
    const token = checkoutToken(id);

    if (token === null) {
      forgetCheckout(id);
      continue;
    }

    const found = await checkoutCalls(id, token).find();

    if (!found.ok) {
      if ((found.refusal.status ?? 500) < 500) {
        forgetCheckout(id);
      }

      continue;
    }

    keepBought(found.data);

    if (found.data.status !== 'OPEN') {
      forgetCheckout(id);
    }
  }
}

/** Finishes, as the app starts, the checkouts paid while it was closed (decision 1063). */
export function useFinishPaidCheckouts(): void {
  useEffect(() => {
    void finishPaidCheckouts();
  }, []);
}
