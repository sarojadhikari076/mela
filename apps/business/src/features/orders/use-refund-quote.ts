import type { RefundQuote, RefundSelection } from '@mela/contracts';
import { useEffect, useEffectEvent, useState } from 'react';

/** A pause in typing before the server is asked again, as the dashboard waits (decision 552). */
const QUOTE_DELAY_MS = 250;

/** The server's quote for a choice, or why it can't give one, in the account's words. */
export type AskQuote = (selection: RefundSelection) => Promise<RefundQuote | string>;

/** What the server answered, and the choice it answered for. */
type Answer = { asked: string; quote: RefundQuote | null; problem: string | null };

/**
 * The server's quote for the choices as they settle, and why not when it can't give one. An
 * answer for an earlier choice is never shown for this one.
 */
export function useRefundQuote(selection: RefundSelection | null, onQuote: AskQuote) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const ask = useEffectEvent(onQuote);
  const asked = selection === null ? null : JSON.stringify(selection);

  useEffect(() => {
    if (asked === null) {
      return;
    }

    let isCurrent = true;
    const timer = setTimeout(() => {
      void ask(JSON.parse(asked) as RefundSelection).then((reply) => {
        if (isCurrent) {
          setAnswer(
            typeof reply === 'string'
              ? { asked, quote: null, problem: reply }
              : { asked, quote: reply, problem: null },
          );
        }
      });
    }, QUOTE_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [asked]);

  return answer !== null && answer.asked === asked
    ? { quote: answer.quote, problem: answer.problem }
    : { quote: null, problem: null };
}
