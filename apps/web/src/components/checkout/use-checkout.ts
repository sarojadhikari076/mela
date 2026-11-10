'use client';

import { attempt, checkoutsControllerFind } from '@mela/api-client';
import { checkoutSchema, type CheckoutView } from '@mela/contracts';
import { useCallback, useEffect, useState } from 'react';

import { browserApi, readCheckoutToken } from '../../lib/browser-api';

/** The buyer's checkout, read with the token this tab holds for it. */
export function useCheckout(id: string) {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [checkout, setCheckout] = useState<CheckoutView | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  const [isUnreachable, setIsUnreachable] = useState(false);
  // The countdown is only a display, and a phone's clock can run fast, so reaching zero asks the
  // server rather than concluding. Doc 07: the hold ends when the server says it has. Before this,
  // a fast clock shut a buyer out of a live hold with no way back.
  const endHold = useCallback(() => {
    void (async () => {
      const result = await attempt(() =>
        checkoutsControllerFind({
          client: browserApi,
          path: { id },
          headers: { 'x-checkout-token': readCheckoutToken(id) ?? '' },
        }),
      );

      if (result.ok && result.data) {
        setCheckout(checkoutSchema.parse(result.data));
      }
    })();
  }, [id]);

  useEffect(() => {
    const saved = readCheckoutToken(id);

    queueMicrotask(() => {
      setToken(saved);
    });

    if (!saved) {
      return;
    }

    void (async () => {
      const result = await attempt(() =>
        checkoutsControllerFind({
          client: browserApi,
          path: { id },
          headers: { 'x-checkout-token': saved },
        }),
      );

      if (result.ok) {
        setCheckout(result.data ? checkoutSchema.parse(result.data) : null);
        setIsMissing(!result.data);

        return;
      }

      // Only the server refusing means this link is wrong. No reply at all, or a 5xx, says nothing
      // about the checkout, and telling a buyer their link can't be opened sent them back to the
      // event to start again when their hold was still perfectly good.
      if (result.status !== null && result.status < 500) {
        setIsMissing(true);

        return;
      }

      setIsUnreachable(true);
    })();
  }, [id]);

  return { token, checkout, setCheckout, isMissing, isUnreachable, endHold };
}
