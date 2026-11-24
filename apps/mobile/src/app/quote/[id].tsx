import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import {
  acceptQuote,
  quoteKey,
  quoteQuery,
  requestQuoteCode,
  type QuoteAnswer,
} from '../../features/quote/quote-query';
import { QuoteScreen } from '../../features/quote/quote-screen';
import { failureOf, familyKeys } from '../../shared/family/family-api';
import { useProblemWords } from '../../shared/problem-words';

/** The quote no longer open: replaced, accepted elsewhere or closed (doc 08's 409). */
const CONFLICT = 409;

/** A palace's quote, by the token its link handed over, accepted with the family's code. */
export default function QuoteRoute() {
  const { id, token = '' } = useLocalSearchParams<{ id: string; token?: string }>();
  const t = useTranslations('quote');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const quote = useQuery(quoteQuery(id, token));
  const isRefused = token === '' || (quote.isError && failureOf(quote.error) !== 'unreachable');

  /** The quote as the API now has it, or what went wrong, re-reading one no longer open. */
  const settle = async (answer: QuoteAnswer): Promise<string | null> => {
    if ('quote' in answer) {
      queryClient.setQueryData(quoteKey(id), answer.quote);

      return null;
    }

    if (answer.refused.status === CONFLICT) {
      await quote.refetch();
    }

    return problemWords(answer.refused);
  };

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <QuoteScreen
        onAccept={async (code) => {
          const problem = await settle(await acceptQuote(id, token, code));

          if (problem === null) {
            toast.show({ variant: 'success', label: t('accepted') });
            // The family's page now has the total, the plates and the schedule agreed.
            await queryClient.invalidateQueries({ queryKey: familyKeys.all });
          }

          return problem;
        }}
        onRequestCode={async () => settle(await requestQuoteCode(id, token))}
        onRetry={() => {
          void quote.refetch();
        }}
        problem={isRefused ? 'refused' : quote.isError ? 'unreachable' : null}
        quote={quote.data}
      />
    </>
  );
}
