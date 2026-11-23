import {
  attempt,
  publicQuotesControllerAccept,
  publicQuotesControllerRequestCode,
  publicQuotesControllerView,
  type Attempt,
} from '@mela/api-client';
import { publicQuoteSchema, type PublicQuote } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { FamilyCallFailed, failureOf } from '../../shared/family/family-api';
import { api } from '../../shared/session';

/** The quote's token travels in a header from the link's fragment, never in an address (701). */
const quoteHeaders = (token: string) => ({ 'x-quote-token': token });

export const quoteKey = (quoteId: string) => ['quote', quoteId] as const;

/** A palace's quote for a family, by the token its link carried; kept, so it opens offline. */
export function quoteQuery(quoteId: string, token: string) {
  return queryOptions({
    queryKey: quoteKey(quoteId),
    queryFn: async () => {
      const result = await attempt(() =>
        publicQuotesControllerView({
          client: api,
          path: { quoteId },
          headers: quoteHeaders(token),
        }),
      );

      if (!result.ok) {
        throw new FamilyCallFailed(result.status, result.code);
      }

      return publicQuoteSchema.parse(result.data);
    },
    enabled: token !== '',
    retry: (count, error) => failureOf(error) === 'unreachable' && count < 2,
  });
}

/** A call on the quote, answered with the quote as it now stands, or why not. */
export type QuoteAnswer = { quote: PublicQuote } | { refused: Attempt<unknown> & { ok: false } };

async function answered(call: () => Promise<Attempt<unknown>>): Promise<QuoteAnswer> {
  const result = await call();

  return result.ok ? { quote: publicQuoteSchema.parse(result.data) } : { refused: result };
}

/** Texts a code to the number the venue has for the family; the link alone accepts nothing. */
export const requestQuoteCode = (quoteId: string, token: string) =>
  answered(() =>
    attempt(() =>
      publicQuotesControllerRequestCode({
        client: api,
        path: { quoteId },
        headers: quoteHeaders(token),
      }),
    ),
  );

/** Accepts the quote with the code typed back (P1e): the booking is agreed on these terms. */
export const acceptQuote = (quoteId: string, token: string, code: string) =>
  answered(() =>
    attempt(() =>
      publicQuotesControllerAccept({
        client: api,
        path: { quoteId },
        headers: quoteHeaders(token),
        body: { code },
      }),
    ),
  );
