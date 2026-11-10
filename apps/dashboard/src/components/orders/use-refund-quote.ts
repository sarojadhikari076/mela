'use client';

import { attempt, refundsControllerQuote } from '@mela/api-client';
import { refundQuoteSchema, type RefundQuote } from '@mela/contracts';
import { parseAmount } from '@mela/pricing';
import { useEffect, useMemo, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

const QUOTE_DELAY_MS = 250;
export const KINDS = [
  { id: 'FULL', label: 'Everything left' },
  { id: 'ITEMS', label: 'Choose items' },
  { id: 'AMOUNT', label: 'An amount' },
] as const;

export type Kind = (typeof KINDS)[number]['id'];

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
  const [quote, setQuote] = useState<RefundQuote | null>(null);
  const [quoteProblem, setQuoteProblem] = useState<string | null>(null);

  const selection = useMemo(() => {
    if (kind === 'AMOUNT') {
      const amountMinor = parseAmount(typedAmount);

      // Null is "not a number yet" and zero is "£0.00", and both leave nothing to refund — but
      // they are different things, and truthiness said so only by accident.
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

  useEffect(() => {
    if (!selection) {
      return undefined;
    }

    let isCurrent = true;
    const timer = setTimeout(() => {
      void attempt(() =>
        refundsControllerQuote({
          client: browserApi,
          path: { orgId: organizationId, orderId },
          body: selection,
        }),
      ).then((result) => {
        if (isCurrent) {
          setQuote(result.ok ? refundQuoteSchema.parse(result.data) : null);
          setQuoteProblem(result.ok ? null : result.message);
        }
      });
    }, QUOTE_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [selection, organizationId, orderId]);

  const shownQuote = selection ? quote : null;
  const shownProblem = selection ? quoteProblem : null;

  return { selection, shownQuote, shownProblem };
}
