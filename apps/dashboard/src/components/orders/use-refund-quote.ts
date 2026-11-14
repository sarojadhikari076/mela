'use client';

import { attempt, refundsControllerQuote } from '@mela/api-client';
import { refundQuoteSchema } from '@mela/contracts';
import { parseAmount } from '@mela/pricing';
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useSettledValue } from '../../shared/query/use-settled-value';

const QUOTE_DELAY_MS = 250;
/** What a refund can take back, each with its words under `orderRefund.kind`. */
export const KINDS = ['FULL', 'ITEMS', 'AMOUNT'] as const;

export type Kind = (typeof KINDS)[number];

export type UseRefundQuoteArgs = {
  organizationId: string;
  orderId: string;
  kind: Kind;
  typedAmount: string;
  ticketIds: string[];
  addOns: Record<string, string>;
  includeFees: boolean;
  returnToSale: boolean;
};

/** What the form would refund, and the server's quote for it. */
export function useRefundQuote({
  organizationId,
  orderId,
  kind,
  typedAmount,
  ticketIds,
  addOns,
  includeFees,
  returnToSale,
}: UseRefundQuoteArgs) {
  const sayProblem = useProblem();
  const selection = useMemo(() => {
    if (kind === 'AMOUNT') {
      const amountMinor = parseAmount(typedAmount);

      // Null is "not a number yet" and zero is "£0.00", and both leave nothing to refund — but
      // they are different things, so each is tested for rather than left to truthiness.
      return amountMinor !== null && amountMinor > 0 ? { kind, amountMinor } : null;
    }

    if (kind === 'FULL') {
      return { kind, includeFees, returnToSale };
    }

    const items = Object.entries(addOns).flatMap(([orderItemId, text]) => {
      const quantity = Number(text);

      return Number.isInteger(quantity) && quantity > 0 ? [{ orderItemId, quantity }] : [];
    });

    return ticketIds.length + items.length > 0
      ? { kind, ticketIds, items, includeFees, returnToSale }
      : null;
  }, [kind, typedAmount, ticketIds, addOns, includeFees, returnToSale]);

  // A quote is a read, sent as a POST because the selection is a body. It waits for a pause in
  // typing, and the last quote stays up while the next is on its way.
  const asked = useSettledValue(selection, QUOTE_DELAY_MS);
  const quoted = useQuery({
    queryKey: ['refund-quote', organizationId, orderId, asked],
    queryFn:
      asked === null
        ? skipToken
        : async () => {
            const result = await attempt(() =>
              refundsControllerQuote({
                client: browserApi,
                path: { orgId: organizationId, orderId },
                body: asked,
              }),
            );

            if (!result.ok) {
              throw new Error(sayProblem(result));
            }

            return refundQuoteSchema.parse(result.data);
          },
    // Money: a quote is asked for again rather than reused, and a refusal is final.
    staleTime: 0,
    retry: false,
    placeholderData: keepPreviousData,
  });

  const shownQuote = selection ? (quoted.data ?? null) : null;
  const shownProblem = selection && quoted.error ? quoted.error.message : null;
  // The quote on screen is for what the form says now: the pause after the last change has
  // passed, that is what was asked, and no newer answer is on its way. Until then the last
  // quote stays up, and a refund sent from it could give back a different amount from the one
  // the organiser confirmed, such as with the booking fee just switched off.
  const isCurrent =
    selection !== null &&
    asked === selection &&
    quoted.data !== undefined &&
    !quoted.isPlaceholderData &&
    !quoted.isFetching;
  /** A refund may be sent: the quote is current, and gives something back. */
  const canRefund = isCurrent && quoted.data.amount.amountMinor > 0;

  return { selection, shownQuote, shownProblem, canRefund };
}
