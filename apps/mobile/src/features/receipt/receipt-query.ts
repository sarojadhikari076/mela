import { attempt, receiptsControllerRead } from '@mela/api-client';
import { publicReceiptSchema, type Language } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { FamilyCallFailed, failureOf } from '../../shared/family/family-api';
import { api } from '../../shared/session';

/** The receipt's key travels in a header, never in an address a server logs (decision 725). */
const RECEIPT_TOKEN_HEADER = 'x-receipt-token';

/** A receipt in the reader's language, kept on the phone so it opens with no signal. */
export function receiptQuery(receiptId: string, token: string, language: Language) {
  return queryOptions({
    queryKey: ['receipt', receiptId, language],
    queryFn: async () => {
      const result = await attempt(() =>
        receiptsControllerRead({
          client: api,
          path: { receiptId },
          query: { language },
          headers: { [RECEIPT_TOKEN_HEADER]: token },
        }),
      );

      if (!result.ok) {
        throw new FamilyCallFailed(result.status, result.code);
      }

      return publicReceiptSchema.parse(result.data);
    },
    enabled: token !== '',
    retry: (count, error) => failureOf(error) === 'unreachable' && count < 2,
  });
}
