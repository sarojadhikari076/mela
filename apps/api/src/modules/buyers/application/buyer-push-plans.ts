import type { Language, OrderStatus } from '@mela/contracts';
import { translatorFor } from '@mela/emails';

import type { BuyerPush, PushWords } from '../../notifications/index.js';

/** The orders an event's pushes reach: those with tickets that scan, or that did if cancelled. */
export const ORDERS_HEARING: Record<'tomorrow' | 'moved' | 'cancelled', readonly OrderStatus[]> = {
  tomorrow: ['PAID', 'PARTIALLY_REFUNDED'],
  moved: ['PAID', 'PARTIALLY_REFUNDED'],
  cancelled: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'],
};

/**
 * Facts a push's words name: an event, a household, a function and how many of its tasks are due.
 * Never a code, an amount or a number.
 */
export type PushFacts = { event?: string; household?: string; function?: string; due?: number };

/** Each of Mela's pushes, as `@mela/emails` names its words under `push.mela`. */
type MelaPushWords =
  | 'ticketsReady'
  | 'eventTomorrow'
  | 'eventMoved'
  | 'eventCancelled'
  | 'householdAnswered'
  | 'blessingWaiting'
  | 'problemReply';

/** What a push says, in one reader's language (doc 23's rule, decision 1050). */
export function buyerPushWords(push: BuyerPush, facts: PushFacts, language: Language): PushWords {
  const t = translatorFor(language);
  const event = facts.event ?? '';
  const words = (key: MelaPushWords, values: Record<string, string>) => ({
    title: t(`push.mela.${key}.title`),
    body: t(`push.mela.${key}.body`, values),
  });

  switch (push.kind) {
    case 'TICKETS_READY':
      return words('ticketsReady', { event });
    case 'EVENT_TOMORROW':
      return words('eventTomorrow', { event });
    case 'EVENT_CHANGED':
      return words(push.change === 'MOVED' ? 'eventMoved' : 'eventCancelled', { event });
    case 'HOUSEHOLD_ANSWERED':
      return words('householdAnswered', { household: facts.household ?? '' });
    case 'BLESSING_WAITING':
      return words('blessingWaiting', {});
    case 'PROBLEM_REPLY':
      return words('problemReply', { event });
    case 'PLAN_DUE':
      return planDueWords(facts, language);
  }
}

/** A function's tasks coming due: its own name, or "Your function", over how many (1116). */
function planDueWords({ function: name, due }: PushFacts, language: Language): PushWords {
  const t = translatorFor(language);

  return {
    title: name || t('push.mela.planDue.untitled'),
    body: t('push.mela.planDue.body', { count: due ?? 0 }),
  };
}

/** Mela's screen a tap opens (doc 23): the order, the family's page, the report, or a function. */
export const melaPaths = {
  order: (code: string) => `/order/${code}`,
  guests: (bookingId: string) => `/function/${bookingId}/guests`,
  abroad: (bookingId: string) => `/function/${bookingId}/abroad`,
  problem: (reference: string) => `/problem/${reference}`,
  occasion: (occasionId: string) => `/occasion/${occasionId}`,
  occasionGuests: (occasionId: string) => `/occasion/${occasionId}/guests`,
};
